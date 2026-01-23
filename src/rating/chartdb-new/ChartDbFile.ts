import type { Game } from "../../Game";
import type {
  ParsedChartDbFileSchema,
  ParsedVersionSchema,
  UnparsedChartDbFileSchema,
  UnparsedVersionSchema,
} from "./ChartDbFileSchema";

function parseDate(date: string): Date {
  // straightforward for now but I might want to do things like switch to JP timezone or etc.
  return new Date(date);
}

function parseVersionSchema(version: UnparsedVersionSchema): ParsedVersionSchema {
  // If a version doesn't have a date, then its date is the date of the first version in its versions array. If the versions array doesn't exist, raise an error.
  let versions = null;
  if (version.versions) {
    versions = version.versions.map(parseVersionSchema);
  }

  let date: Date;
  if (version.date) {
    date = parseDate(version.date);
  } else {
    if (versions == null || versions.length === 0) {
      throw new Error(`Version "${version.name}" has no date and no versions array`);
    }
    const firstVersion = versions[0]!;
    date = firstVersion.date;
  }

  const isNew = version.isNew !== undefined ? version.isNew : false;

  return {
    name: version.name,
    isNew,
    versions: versions !== null ? versions : undefined,
    date,
  };
}

function parseNewVersions(versions: ParsedVersionSchema[]): ParsedVersionSchema[] {
  function collectNewVersions(versions: ParsedVersionSchema[]) {
    for (const version of versions) {
      if (version.isNew) {
        newVersions.push(version);
      }
      if (version.versions) {
        collectNewVersions(version.versions);
      }
    }
  }

  const newVersions: ParsedVersionSchema[] = [];
  collectNewVersions(versions);
  newVersions.sort((a, b) => a.date.getTime() - b.date.getTime());
  return newVersions;
}

export class ChartDbFile<G extends Game> {
  songs: ParsedChartDbFileSchema<G>["songs"];
  changes: ParsedChartDbFileSchema<G>["changes"];
  versions: ParsedChartDbFileSchema<G>["versions"];
  newVersions: ParsedVersionSchema[];

  constructor(data: UnparsedChartDbFileSchema<G>) {
    this.songs = data.songs.map((song) => ({
      ...song,
      date_added: parseDate(song.date_added),
      date_removed: song.date_removed ? parseDate(song.date_removed) : undefined,
    }));
    this.changes = data.changes.map((change) => ({
      date: parseDate(change.date),
      songs: change.songs,
    }));
    this.versions = data.versions.map(parseVersionSchema);
    this.newVersions = parseNewVersions(this.versions);
  }
}
