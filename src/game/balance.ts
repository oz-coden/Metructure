import type { Building } from "./board.ts";

export type Effect = Readonly<{
  source: Building;
  operation: "add" | "multiply";
  value: number;
  range: "direct" | "network";
  repeat: "each" | "once";
}>;

export type Rule = Readonly<{ base: number; effects: readonly Effect[] }>;
export type RuleSet = Readonly<Record<Building, Rule>>;

type Options = Partial<Pick<Effect, "range" | "repeat">>;

export function add(source: Building, value: number, options: Options = {}): Effect {
  return { operation: "add", source, value, range: "network", repeat: "each", ...options };
}

export function times(source: Building, value: number, options: Options = {}): Effect {
  return { ...add(source, value, options), operation: "multiply" };
}

// Initial balance shared by the two presets. All additive effects apply
// before all multipliers, independent of the order of the entries.
const station = times("metro", 10, { repeat: "once" });
const office = times("office", 2);
export const initial: RuleSet = {
  home: {
    base: 10,
    effects: [
      add("home", 10),
      add("road", 5),
      times("shop", 2),
      office,
      times("park", 5, { repeat: "once" }),
      station,
    ],
  },
  shop: {
    base: 5,
    effects: [add("home", 5), add("shop", 5), add("factory", 10), add("road", 5), office, station],
  },
  factory: {
    base: 20,
    effects: [add("shop", 10), add("factory", 10), add("road", 10), office, station],
  },
  office: {
    base: 20,
    effects: [
      add("home", 10),
      add("shop", 10),
      add("factory", 5),
      add("office", 10),
      add("road", 5),
      station,
    ],
  },
  park: {
    base: 10,
    effects: [add("park", 10), add("road", 5), station],
  },
  road: { base: 5, effects: [add("road", 10)] },
  metro: { base: 0, effects: [] },
};

export const racket: RuleSet = {
  ...initial,
  home: {
    ...initial.home,
    effects: [...initial.home.effects, add("factory", -15, { range: "direct" })],
  },
};

// For balance experiments spread a preset and override the affected entries here.
export const activeRules: RuleSet = initial;
