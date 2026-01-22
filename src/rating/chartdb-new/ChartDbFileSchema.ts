import { Game } from "../../Game";
import type { OngekiDifficulty } from "../ongeki/types";

type ChartSchemaVariant = "songs" | "changes";

type PartialWhenChangeVariant<Flag extends ChartSchemaVariant, T> = Flag extends "changes"
  ? Partial<T>
  : T;

export type OngekiChartSchema<Variant extends ChartSchemaVariant> = Partial<
  Record<OngekiDifficulty, PartialWhenChangeVariant<Variant, OngekiChart>>
>;

export type OngekiChart = {
  level: number;
  maxPlatinumScore: number;
  bells: number;
};

export type Chart<G extends Game> = {
  [Game.ONGEKI]: OngekiChart;
}[G];

type ChartSchema<G extends Game, Variant extends ChartSchemaVariant> = {
  [Game.ONGEKI]: OngekiChartSchema<Variant>;
}[G];

type VersionSchema = {
  name: string;
  date?: string;
  versions?: VersionSchema[];
};

export type ChartDbFileSchema<Parsed extends boolean, G extends Game> = {
  songs: {
    tag: string;
    title: string;
    artist: string;
    date_added: Parsed extends true ? Date : string;
    date_removed?: Parsed extends true ? Date : string;
    charts: ChartSchema<G, "songs">;
    jacketPath: string;
  }[];
  changes: {
    date: Parsed extends true ? Date : string;
    songs: {
      [tag: string]: {
        charts: ChartSchema<G, "changes">;
      };
    };
  }[];
  versions: VersionSchema[];
  newVersions: string[];
};

export type Song<G extends Game> = ChartDbFileSchema<true, G>["songs"][number];
