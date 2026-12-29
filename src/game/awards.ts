import {
  adjacent,
  buildings,
  counts,
  HAND_SIZE,
  indexAt,
  indices,
  SIDE,
  type City,
} from "./board.ts";
import { localReach } from "./network.ts";
import { evaluate, type Score } from "./score.ts";

// A local road and a subway can both serve the same lot. Count subway service
// only when the destination would be unreachable without the remote station.
function inspect(city: City, score: Score, recorded: boolean) {
  const { cells, land } = city;
  const used = counts(cells);
  const tiles = Object.values(used).reduce((a, b) => a + b, 0);
  const homes = indices
    .filter((i) => cells[i] === "home")
    .map((i) => {
      const lot = score.lots[i]!;
      const local = localReach(cells, i);
      const near = adjacent[i]!;
      const destinations = lot.connected.filter(
        (n) => cells[n] === "shop" || cells[n] === "office",
      );
      return {
        garden: near.some((n) => cells[n] === "park"),
        byRoad: destinations.some((n) => !near.includes(n) && local.has(n)),
        byTrain: destinations.some((n) => !local.has(n)),
        destinations: destinations.length,
        points: lot.points,
      };
    });
  const roads = indices.filter((i) => cells[i] === "road");
  const bridges = roads.filter((i) => land[i] === "river").length;
  const crossing = roads.some((i) => {
    const x = i % SIDE;
    const y = Math.floor(i / SIDE);
    return [indexAt(x - 1, y), indexAt(x + 1, y), indexAt(x, y - 1), indexAt(x, y + 1)].every(
      (n) => cells[n] === "road",
    );
  });
  const courtyard = indices.some(
    (i) =>
      cells[i] === "park" &&
      adjacent[i]!.length === 8 &&
      adjacent[i]!.every((n) => cells[n] === "home"),
  );
  return { tiles, used, homes, bridges, crossing, courtyard, recorded, total: score.total };
}

type Facts = ReturnType<typeof inspect>;
function award(id: string, name: string, hint: string, test: (facts: Facts) => boolean) {
  return { id, name, hint, key: "metructure.v1.award." + id, test };
}

export const groups = [
  {
    name: "街づくり",
    items: [
      award("first", "街のはじまり", "タイルを1枚置く", (f) => f.tiles > 0),
      award("garden", "窓から公園", "住宅の隣に公園がある街をつくる", (f) =>
        f.homes.some((h) => h.garden),
      ),
      award("variety", "小さな大都会", "7種類のタイルを同じ街に置く", (f) =>
        buildings.every((t) => f.used[t] > 0),
      ),
      award("full", "最後の一枚", "80枚の手札を使い切る", (f) => f.tiles === HAND_SIZE),
      award("album", "街の絵はがき", "街をアルバムに記録する", (f) => f.recorded && f.tiles > 0),
    ],
  },
  {
    name: "交通網",
    items: [
      award("bridge", "川を渡って", "川に道路を置いて橋を架ける", (f) => f.bridges > 0),
      award("detour", "角を曲がれば", "道路1マスを挟んで住宅と商業かオフィスをつなぐ", (f) =>
        f.homes.some((h) => h.byRoad),
      ),
      award("crossing", "十字路", "道路の上下左右すべてに道路をつなぐ", (f) => f.crossing),
      award("stations", "地下鉄開通", "地下鉄の駅を2つ置く", (f) => f.used.metro >= 2),
      award(
        "commute",
        "地下鉄でお出かけ",
        "住宅から地下鉄でしか届かない商業かオフィスにつなぐ",
        (f) => f.homes.some((h) => h.byTrain),
      ),
    ],
  },
  {
    name: "スコア",
    items: [
      award("ten-thousand", "万点の街", "街のスコアが1万点に届く", (f) => f.total >= 10_000n),
      award("million", "ミリオンシティ", "街のスコアが100万点に届く", (f) => f.total >= 1_000_000n),
      award("doubles", "倍々ゲーム", "住宅1軒に商業とオフィスを合計10棟以上つなぐ", (f) =>
        f.homes.some((h) => h.destinations >= 10),
      ),
      award("penthouse", "億ション", "住宅1軒で1億点以上を獲得する", (f) =>
        f.homes.some((h) => h.points >= 100_000_000n),
      ),
      award(
        "billion",
        "ビリオンシティ",
        "街のスコアが10億点に届く",
        (f) => f.total >= 1_000_000_000n,
      ),
      award(
        "trillion",
        "トリリオンシティ",
        "街のスコアが1兆点に届く",
        (f) => f.total >= 1_000_000_000_000n,
      ),
    ],
  },
  {
    name: "隠し実績",
    secret: true,
    items: [
      award(
        "terminus",
        "乗客募集中",
        "街にあるのが地下鉄の駅2つだけになる",
        (f) => f.used.metro === 2 && f.tiles === 2,
      ),
      award("courtyard", "みんなの中庭", "公園の周囲8マスを住宅で囲む", (f) => f.courtyard),
      award(
        "banks",
        "川はそのまま",
        "橋を架けずに80枚すべてを置く",
        (f) => f.tiles === HAND_SIZE && !f.bridges,
      ),
    ],
  },
];

export const awards = groups.flatMap((g) => g.items);

// The release carries its own display catalogue. Play never needs to run the game to list rewards.
export const awardIndex = groups.map((g) => [
  g.name,
  g.items.map((a) => [a.name, a.hint, a.key, !!g.secret]),
]);

export function earned(city: City, score: Score = evaluate(city.cells), recorded = false) {
  const facts = inspect(city, score, recorded);
  return awards.filter((a) => a.test(facts));
}
