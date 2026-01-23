import type { Game } from "../../Game";
import type {
  ParsedChartDbFileSchema,
  UnparsedChartDbFileSchema,
  VersionSchema,
} from "./ChartDbFileSchema";

function parseDate(date: string): Date {
  // straightforward for now but I might want to do things like switch to JP timezone or etc.
  return new Date(date);
}

type Version = {
  name: string;
  isNew: boolean;
  start: Date;
  end: Date;
  versions?: Version[];
};

function parseVersions(versions: VersionSchema[], end: Date): Version[] {
  function getDate(curr: VersionSchema): Date {
    if ("date" in curr) {
      return new Date(curr.date!);
    } else {
      // Get the date from the first item in the 'versions' list
      if ("versions" in curr) {
        if (curr.versions!.length > 0) {
          return getDate(curr.versions![0]!);
        }
      }
      throw new Error(`Version ${JSON.stringify(curr)} has no date and no versions array`);
    }
  }
  const newVersions = [];
  for (let i = 0; i < versions.length; i++) {
    const curr = versions[i]!;
    const currStartDate = getDate(curr);
    const currEndDate = i + 1 < versions.length ? getDate(versions[i + 1]!) : end;
    const isNew = curr.isNew !== undefined ? curr.isNew : false;

    const nv: Version = {
      name: curr.name,
      isNew,
      start: currStartDate,
      end: currEndDate,
      versions: "versions" in curr ? parseVersions(curr.versions!, currEndDate) : undefined,
    };
    newVersions.push(nv);
  }
  return newVersions;
}

function parseNewVersions(versions: Version[]): Version[] {
  function collectNewVersions(versions: Version[]) {
    for (const version of versions) {
      if (version.isNew) {
        newVersions.push(version);
      }
      if (version.versions) {
        collectNewVersions(version.versions);
      }
    }
  }

  const newVersions: Version[] = [];
  collectNewVersions(versions);
  newVersions.sort((a, b) => a.start.getTime() - b.start.getTime());
  return newVersions;
}

export class ChartDbFile<G extends Game> {
  songs: ParsedChartDbFileSchema<G>["songs"];
  changes: ParsedChartDbFileSchema<G>["changes"];
  versions: Version[];
  newVersions: Version[];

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
    this.versions = parseVersions(data.versions, new Date());
    this.newVersions = parseNewVersions(this.versions);
  }
}
