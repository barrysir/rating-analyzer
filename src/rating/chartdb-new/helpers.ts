import type { Game } from "../../Game";
import type { Difficulty } from "../generics";
import type { ChartDbFileSchema } from "./ChartDbFileSchema";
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

function parseChartDbData<G extends Game>(
  data: ChartDbFileSchema<false, G>,
): ChartDbFileSchema<true, G> {
  // Parse the data by converting string dates to Date objects
  return {
    songs: data.songs.map((song) => ({
      ...song,
      date_added: new Date(song.date_added),
      date_removed: song.date_removed ? new Date(song.date_removed) : undefined,
    })),
    changes: data.changes.map((change) => ({
      date: new Date(change.date),
      songs: change.songs,
    })),
    versions: data.versions,
    newVersions: data.newVersions,
  };
}
