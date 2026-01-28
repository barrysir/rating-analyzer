import { Game } from "../Game";

export type KamaiUser = {
  user: number;
  game: string;
  playtype: string;
};

export type KamaiScore<G extends Game> = {
  timeAchieved: number;
  scoreData: KamaiScoreData<G>;
  scoreID: string;
  chartID: string;
};

export type KamaiSong<G extends Game> = {
  altTitles: string[];
  artist: string;
  data: {
    duration: number;
    genre: string;
  };
  id: number;
  searchTerms: string[];
  title: string;
};

export type KamaiChart<G extends Game> = {
  chartID: string;
  songID: number;
  difficulty: string;
  isPrimary: boolean;
  level: string;
  levelNum: number;
  playtype: string;
  versions: string[];
};

// ------ Game specific data (todo: move to its own file?) ------

export type KamaiScoreData<G extends Game> = {
  [Game.ONGEKI]: KamaiOngekiScoreData;
}[G];

export type KamaiOngekiScoreData = {
  score: number;
  platinumScore: number;
  judgements: OngekiKamaiJudgements;
  optional: {
    damage: number;
    bellCount: number;
  };
};

export type OngekiKamaiJudgements = {
  cbreak: number;
  break: number;
  hit: number;
  miss: number;
};
