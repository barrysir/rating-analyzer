import type { KamaiScore } from "./get-kamai/kamai-types";
import type { ChartId } from "./rating/chartdb/ChartDb";
import type { Game } from "./web/types";

export type UserScoreDatabase = {
  game: Game;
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
    kamai: KamaiScore;
  }[];
};
