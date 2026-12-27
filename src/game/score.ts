import { adjacent, counts, indices, type Counts, type Layout } from "./board.ts";
import { activeRules, type Rule, type RuleSet } from "./balance.ts";
import { network } from "./network.ts";

export function contribution(rule: Rule, direct: Counts, network: Counts) {
  let bonus = 0n;
  let multiplier = 1n;
  for (const effect of rule.effects) {
    const count = (effect.range === "direct" ? direct : network)[effect.source];
    if (!count) continue;
    const repeats = effect.repeat === "once" ? 1n : BigInt(count);
    const value = BigInt(effect.value);
    if (effect.operation === "add") bonus += value * repeats;
    else multiplier *= value ** repeats;
  }
  const points = (BigInt(rule.base) + bonus) * multiplier;
  return { base: rule.base, bonus, multiplier, points };
}

export function evaluate(cells: Layout, rules: RuleSet = activeRules) {
  const reach = network(cells);
  const lots = indices.map((i) => {
    const type = cells[i];
    if (!type) return null;
    const connected = [...reach(i)].filter((n) => cells[n]);
    const nearby = counts(connected.map((n) => cells[n]!));
    const direct = counts(adjacent[i]!.map((n) => cells[n]!));
    return { type, connected, ...contribution(rules[type], direct, nearby) };
  });
  const total = lots.reduce((sum, lot) => sum + (lot?.points ?? 0n), 0n);
  return { lots, total, rules };
}
export type Score = ReturnType<typeof evaluate>;
