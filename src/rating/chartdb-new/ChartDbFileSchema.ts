import type { Game } from "../../Game";
import type { Chart, Difficulty } from "../generics";

export type VersionSchema = {
  name: string;
  isNew?: boolean;
  date?: string;
  versions?: VersionSchema[];
};

type ChartDbFileSchema<Parsed extends boolean, G extends Game> = {
  songs: {
    tag: string;
    title: string;
    artist: string;
    date_added: Parsed extends true ? Date : string;
    date_removed?: Parsed extends true ? Date : string;
    charts: Record<Difficulty<G>, Chart<G>>;
    jacketPath: string;
  }[];
  changes: {
    date: Parsed extends true ? Date : string;
    songs: {
      [tag: string]: {
        charts: Record<Difficulty<G>, Partial<Chart<G>>>;
      };
    };
  }[];
  versions: VersionSchema[];
};

export type UnparsedChartDbFileSchema<G extends Game> = ChartDbFileSchema<false, G>;
export type ParsedChartDbFileSchema<G extends Game> = ChartDbFileSchema<true, G>;
