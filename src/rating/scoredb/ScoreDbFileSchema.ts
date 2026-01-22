import type { Game } from "../../Game";
import type { KamaiScore } from "../../get-kamai-new/kamai-types";
import type { ChartId } from "../chartdb-new/ChartDbTypes";

export type UserScoreDatabase<G extends Game> = {
  game: G;
  kamaiSearchParams: {
    game: string;
    playtype: string;
  };
  user: {
    id: number;
    name: string;
  };
  scores: {
    chartId: ChartId;
    kamai: KamaiScore<G>;
  }[];
};
