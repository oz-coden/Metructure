import { test } from "node:test";
import assert from "node:assert/strict";
import { add, times, initial, racket } from "../src/game/balance.ts";
import { createCity, place } from "../src/game/board.ts";
import { preview } from "../src/game/preview.ts";
import { contribution, evaluate } from "../src/game/score.ts";
import { formula } from "../src/view/scoring.ts";

const grid = (lots) => Object.assign(Array(100).fill(null), lots);

test("Racket applies -15 only to a direct factory, before the multipliers", () => {
  const cells = grid({ 0: "home", 1: "factory", 10: "shop", 11: "park" });
  assert.equal(evaluate(cells, racket).lots[0].points, -50n);
  assert.equal(evaluate(cells, initial).lots[0].points, 100n);
  const far = grid({ 0: "home", 1: "road", 2: "factory" });
  assert.equal(evaluate(far, racket).lots[0].points, 15n);
});

test("a replacement rule affects the preview, score and explanation with no global mutation", () => {
  const city = place(createCity(4817), 4, "home");
  const custom = { ...initial, home: { base: 7, effects: [times("park", 3), add("park", 4)] } };
  const score = evaluate(city.cells, custom);
  const plan = preview(city, score, 5, "park");
  assert.equal(plan.after.lots[4].points, 33n);
  assert.equal(plan.delta, 36n);
  assert.equal(evaluate(plan.next.cells, custom).total, 43n);
  assert.equal(evaluate(plan.next.cells, initial).total, 60n);
  assert.match(formula(custom.home), /公園.*×3.*公園.*\+4/);
});

test("per-source, once-only and direct effects combine without rounding", () => {
  const rule = {
    base: 5,
    effects: [
      times("shop", 3),
      times("park", 5, { repeat: "once" }),
      add("road", 2, { range: "direct" }),
      add("office", 3, { repeat: "once" }),
    ],
  };
  const result = contribution(rule, { road: 2 }, { shop: 44, park: 2, road: 4, office: 3 });
  assert.equal(result.points, 12n * 3n ** 44n * 5n);
});
