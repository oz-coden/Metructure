import { activeRules, type Effect, type Rule } from "../game/balance.ts";
import type { Building } from "../game/board.ts";

export const labels = {
  home: "住宅",
  shop: "商業",
  factory: "工業",
  office: "オフィス",
  park: "公園",
  road: "道路",
  metro: "地下鉄",
  remove: "撤去",
};

function explain(effect: Effect, compact: boolean) {
  const prefix = effect.range === "direct" ? "隣の" : "";
  const suffix = compact ? "" : effect.repeat === "once" ? "があれば" : "ごとに";
  const operator = effect.operation === "multiply" ? "×" : effect.value < 0 ? "" : "+";
  return prefix + labels[effect.source] + suffix + " " + operator + effect.value;
}

export function formula(rule: Rule, compact = false) {
  return rule.effects.map((effect) => explain(effect, compact)).join("、") || "追加効果なし";
}

export function tip(type: Building | "remove") {
  switch (type) {
    case "remove":
      return "建物を選ぶと手札に戻せます。別の建物を重ねて直接入れ替えることもできます。";
    case "road":
      return "道路を1マス挟んだ先の建物にも効果が届きます。川に置くと橋になります。";
    case "metro":
      return "2駅を置くと、離れた街区もつながります。駅の周りに道路を置いてみましょう。";
    default:
      return "基本 " + activeRules[type].base + "点。 " + formula(activeRules[type], true);
  }
}
