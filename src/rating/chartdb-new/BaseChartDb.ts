import type { Game } from "../../Game";
import type { Difficulty } from "../generics";
import type { ChartDbFileSchema } from "./ChartDbFileSchema";
import type { Song } from "../generics";
import type { Chart } from "../generics";
import type { ChartId } from "./ChartDbTypes";
import type { ChartInfo } from "../generics";
import { makeChartId, parseChartId } from "./helpers";

export abstract class BaseChartDb<G extends Game> {
  private data: ChartDbFileSchema<true, G>;
  private options: { date: Date | null; omnimix: boolean };

  constructor(data: ChartDbFileSchema<true, G>, options: { date: Date | null; omnimix: boolean }) {
    this.options = options;
    this.data = data;
  }

  getSong(tag: string): Song<G> | null {
    // Find the song with the matching tag
    const song = this.data.songs.find((s) => s.tag === tag);

    if (!song) {
      return null;
    }

    // Check date_added condition
    if (this.options.date !== null && song.date_added > this.options.date) {
      return null;
    }

    // Check date_removed condition
    if (
      !this.options.omnimix &&
      song.date_removed &&
      this.options.date &&
      song.date_removed <= this.options.date
    ) {
      return null;
    }

    // Create a copy of the song to avoid mutating the original
    const result: Song<G> = structuredClone(song);

    // Apply changes up to the current date
    for (const change of this.data.changes) {
      // Skip changes after the current date
      if (this.options.date !== null && change.date > this.options.date) {
        continue;
      }

      // Check if this change affects the current song
      const songChange = change.songs[tag];
      if (songChange) {
        // Apply the change by merging the charts
        result.charts = { ...result.charts, ...songChange.charts };
      }
    }

    return result;
  }

  getChartId(tag: string, diff: Difficulty<G>) {
    return makeChartId(tag, diff);
  }

  getChart(chartId: ChartId): ChartInfo<G> | null {
    const { tag, diff } = parseChartId<G>(chartId);
    const song = this.getSong(tag);
    if (song === null) {
      return null;
    }

    const chart = song.charts[diff];
    if (chart === undefined) {
      // console.log(`Could not find ${search.difficulty} chart for song ${JSON.stringify(search)}`);
      return null;
    }
    return this.getChartInfo({ song, chart, diff });
  }

  abstract getChartInfo(obj: { song: Song<G>; chart: Chart<G>; diff: Difficulty<G> }): ChartInfo<G>;
}
