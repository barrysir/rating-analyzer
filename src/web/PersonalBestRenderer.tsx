import type { OngekiPersonalBests } from "../rating/ongeki/OngekiPersonalBests";

export function PersonalBestRenderer<Score extends { points: number }>(props: {
  bests: OngekiPersonalBests<Score>;
}) {
  const asdf = () => {
    const a = [];
    const e = props.bests.bests.entries();
    for (let i = 0; i < 10; i++) {
      const val = e.next();
      if (val === undefined) {
        break;
      }
      a.push(val);
    }
    return a;
  };
  return <div></div>;
}
