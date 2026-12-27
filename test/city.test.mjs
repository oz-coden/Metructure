import { test } from "node:test";
import assert from "node:assert/strict";
import {
  adjacent,
  buildings,
  counts,
  createCity,
  indices,
  place,
  remaining,
} from "../src/game/board.ts";
import { Session } from "../src/game/session.ts";
import { pack, restore, isEntry } from "../src/game/save.ts";
import { network } from "../src/game/network.ts";
import { initial } from "../src/game/balance.ts";
import { evaluate as calculate } from "../src/game/score.ts";
import { preview } from "../src/game/preview.ts";

// These fixtures describe the initial balance, even during a tuning experiment.
const evaluate = (cells) => calculate(cells, initial);

const grid = (lots) => Object.assign(Array(100).fill(null), lots);
const grass = { ...createCity(42), land: Array(100).fill("grass") };

test("edges do not wrap; corners have three neighbours", () => {
  assert.deepEqual(adjacent[0], [1, 10, 11]);
  assert.deepEqual(adjacent[99], [88, 89, 98]);
  assert.equal(adjacent[39].length, 5);
  assert.equal(adjacent[77].length, 8);
});

test("1,000 seed maps are reproducible, connected and playable with all 80 tiles", () => {
  for (let seed = 0; seed < 1000; seed++) {
    let city = createCity(seed);
    assert.deepEqual(city, createCity(seed));
    assert.equal(remaining(city), 80);
    const { land, stock } = city;
    const water = indices.filter((i) => land[i] === "river");
    assert.ok(water.length >= 10 && water.length <= 15);
    assert.equal(land.filter((t) => t === "grass").length, 80);
    const visited = new Set([water[0]]);
    for (const at of visited) {
      for (const n of adjacent[at]) if (land[n] === "river") visited.add(n);
    }
    assert.equal(visited.size, water.length);
    assert.equal(stock.metro, 2);
    assert.ok(
      stock.home >= 10 &&
        stock.shop >= 5 &&
        stock.office >= 5 &&
        stock.factory >= 5 &&
        stock.road >= 10 &&
        stock.park >= 2,
    );
    for (const i of indices) {
      if (land[i] === "grass")
        city = place(
          city,
          i,
          buildings.find((t) => city.stock[t]),
        );
    }
    assert.equal(remaining(city), 0);
    assert.deepEqual(counts(city.cells), stock);
    assert.deepEqual(restore(pack(city)), city);
  }
});

test("terrain, out-of-bounds, no-op and out-of-stock edits never debit the hand", () => {
  const start = createCity(0xffffffff);
  const river = start.land.indexOf("river");
  for (const at of [-1, 100, 0.5, NaN, start.land.indexOf("mountain")]) {
    assert.equal(place(start, at, "road"), start);
  }
  assert.equal(place(start, river, "home"), start);
  const bridge = place(start, river, "road");
  assert.equal(bridge.stock.road, start.stock.road - 1);
  assert.equal(place(bridge, river, "park"), bridge);
  assert.deepEqual(place(bridge, river, null), start);
  const one = place(grass, 0, "metro");
  const two = place(one, 1, "metro");
  assert.equal(place(two, 0, "metro"), two);
  assert.equal(place(two, 2, "metro"), two);
  const next = place(two, 1, "shop");
  assert.equal(next.stock.metro, 1);
  assert.equal(next.stock.shop, grass.stock.shop - 1);
  assert.equal(remaining(next), 78);
  assert.equal(two.cells[1], "metro");
});

test("roads extend just one hop; duplicate routes and self are excluded", () => {
  const cells = grid({ 22: "home", 23: "road", 33: "road", 24: "road", 34: "park", 25: "shop" });
  const near = network(cells)(22);
  assert.ok(near.has(34) && near.has(24));
  assert.ok(!near.has(22) && !near.has(25));
  assert.deepEqual(evaluate(cells).lots[22].connected.sort(), [23, 24, 33, 34]);
});

test("road -> station -> remote station -> road works both ways and stops there", () => {
  const cells = grid({ 0: "home", 11: "road", 22: "metro", 77: "metro", 88: "road", 99: "park" });
  assert.ok(network(cells)(0).has(99));
  assert.ok(network(cells)(99).has(0));
  assert.equal(evaluate(cells).lots[0].points, 1000n);
  cells[77] = null;
  assert.ok(!network(cells)(0).has(99));
  assert.equal(evaluate(cells).lots[0].points, 150n);
  cells[1] = "metro"; // Two local stations do not provide remote exits.
  assert.ok(!network(cells)(0).has(33));
});

test("scoring includes existing lots, avoids a residential penalty and handles each type", () => {
  const cells = grid({ 0: "home", 1: "factory" });
  assert.equal(evaluate(cells).total, 30n);
  const mixed = grid({
    11: "home",
    0: "home",
    1: "shop",
    2: "factory",
    10: "office",
    12: "park",
    20: "road",
    21: "metro",
  });
  const { lots } = evaluate(mixed);
  assert.equal(lots[11].points, 5000n);
  assert.equal(lots[0].points, 80n);
  assert.equal(lots[1].points, 50n);
  assert.equal(lots[2].points, 30n);
  assert.equal(lots[10].points, 550n);
  assert.equal(lots[12].points, 100n);
  assert.equal(lots[20].points, 5n);
  assert.equal(lots[21].points, 0n);
  assert.equal(evaluate(grid({ 0: "park", 11: "park", 1: "road", 2: "road" })).lots[11].points, 30n);
});

test("undo/redo preserves stock across replacements and restarts; no-op keeps redo", () => {
  const game = new Session(grass);
  game.edit(0, "home");
  const first = game.city;
  game.edit(0, "shop");
  const second = game.city;
  game.replace(createCity(7));
  game.undo();
  assert.equal(game.city, second);
  game.undo();
  assert.equal(game.city, first);
  game.edit(0, "home");
  assert.equal(game.canRedo, true);
  game.redo();
  assert.equal(game.city, second);
  game.edit(1, "park");
  assert.equal(game.canRedo, false);
  game.undo();
  game.undo();
  game.undo();
  game.undo();
  assert.equal(game.city, grass);
  assert.equal(game.canUndo, false);
});

test("records reject corrupt or impossible boards, even if inventory is supplied", () => {
  const city = createCity(0);
  const item = { ...pack(city), time: 42, points: "0", name: "テスト" };
  assert.ok(isEntry(item));
  assert.equal(isEntry({ ...item, points: "NaN" }), false);
  assert.ok(!isEntry({ ...item, time: Infinity }));
  const [a, b, c] = indices.filter((i) => city.land[i] === "grass");
  for (const cells of [
    [],
    grid({ 0: "other" }),
    grid({ [city.land.indexOf("mountain")]: "shop" }),
    grid({ [a]: "metro", [b]: "metro", [c]: "metro" }),
  ]) {
    assert.equal(restore({ ...item, cells, stock: { metro: 3 } }), undefined);
  }
  for (const seed of [NaN, 2 ** 32, -1, 0.5, "1"])
    assert.equal(restore({ ...item, seed }), undefined);
});

test("an edit preview includes indirect effects and agrees with committing the same edit", () => {
  let city = place(grass, 0, "home");
  city = place(city, 2, "park");
  const score = evaluate(city.cells);
  const bridge = preview(city, score, 1, "road");
  assert.deepEqual(bridge.next, place(city, 1, "road"));
  // Home: 10 -> 75, park: 10 -> 15, new road: 5.
  assert.equal(bridge.delta, 75n);
  assert.equal(bridge.elsewhere, 70n);
  assert.deepEqual(bridge.connected, new Set([0, 2]));
  assert.equal(city.cells[1], null);
  const remove = preview(bridge.next, bridge.after, 1, null);
  assert.equal(remove.delta, -75n);
  assert.deepEqual(remove.next, city);
  assert.equal(preview(city, score, 0, "home").delta, 0n);
});
