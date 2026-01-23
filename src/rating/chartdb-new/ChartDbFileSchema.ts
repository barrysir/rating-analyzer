import type { Game } from "../../Game";
import type { Chart, Difficulty } from "../generics";

type VersionSchema<Parsed extends boolean> = {
  name: string;
  versions?: VersionSchema<Parsed>[];
} & (Parsed extends true
  ? { isNew: boolean; date: Date }
  : {
      isNew?: boolean;
      date?: string;
    });

export type UnparsedVersionSchema = VersionSchema<false>;
export type ParsedVersionSchema = VersionSchema<true>;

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
  versions: VersionSchema<Parsed>[];
};

export type UnparsedChartDbFileSchema<G extends Game> = ChartDbFileSchema<false, G>;
export type ParsedChartDbFileSchema<G extends Game> = ChartDbFileSchema<true, G>;
