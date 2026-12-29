import test from "node:test";
import assert from "node:assert/strict";
import { adjacent, buildings, createCity, indices, place } from "../src/game/board.ts";
import { awardIndex, awards, earned } from "../src/game/awards.ts";
import { network } from "../src/game/network.ts";
import { evaluate } from "../src/game/score.ts";
import { preview } from "../src/game/preview.ts";
import { defaults, format, mergeAlbum, parseBackup } from "../src/game/backup.ts";
import { pack, restore } from "../src/game/save.ts";

const add = (city, type, ...cells) =>
  cells.reduce((c, i) => {
    const next = place(c, i, type);
    assert.notEqual(next, c, type + " at " + i);
    return next;
  }, city);
const ids = (city) => earned(city).map((a) => a.id);
const start = createCity(4817);

test("preview and committed placement are independent; recording needs a nonempty town", () => {
  const plan = preview(start, evaluate(start.cells), 4, "home");
  assert.deepEqual(ids(start), []);
  assert.deepEqual(earned(start, undefined, true), []);
  assert.deepEqual(ids(plan.next), ["first"]);
  assert.deepEqual(ids(add(plan.next, "park", 5)), ["first", "garden"]);
  assert.deepEqual(
    earned(plan.next, undefined, true).map((a) => a.id),
    ["first", "album"],
  );
});

test("direct, road and subway destinations are distinct; a road on a river is a bridge", () => {
  const house = add(start, "home", 76);
  const direct = add(house, "office", 77);
  const local = add(direct, "road", 66);
  assert(!ids(local).includes("detour"));
  assert(ids(add(local, "shop", 56)).includes("detour"));
  const route = add(add(local, "metro", 75, 18), "shop", 17);
  assert(ids(route).includes("commute"));
  assert(!ids(add(route, null, 18)).includes("commute"));
  assert(!ids(add(local, "metro", 75, 18)).includes("commute"));
  assert(!ids(add(start, "road", 5)).includes("bridge"));
  assert(ids(add(start, "road", 6)).includes("bridge"));
  assert(!ids(add(start, "road", 69, 68, 59, 79, 70)).includes("crossing"));
});

test("billion and trillion use independent, inclusive city score thresholds", () => {
  const score = evaluate(start.cells);
  for (const [id, name, threshold] of [
    ["billion", "ビリオンシティ", 1_000_000_000n],
    ["trillion", "トリリオンシティ", 1_000_000_000_000n],
  ]) {
    const matches = (total) => earned(start, { ...score, total }).find((a) => a.id === id);
    assert.equal(matches(threshold - 1n), undefined);
    assert.equal(matches(threshold).name, name);
    assert.equal(matches(threshold).key, "metructure.v1.award." + id);
    assert(matches(threshold + 1n));
  }
});

test("all 19 achievements are reachable on legal boards without changing scoring rules", () => {
  const results = new Set();
  function check(city, saved = false) {
    const restored = restore(pack(city));
    assert.deepEqual(restored, city);
    for (const entry of earned(restored, undefined, saved)) results.add(entry.id);
  }
  // Map 38 supplies 10 shops and 19 offices, all reachable from one house.
  let city = add(createCity(38), "metro", 75, 22);
  check(city);
  city = add(add(city, "home", 76), "park", 66);
  city = add(city, "road", 65, 67, 85, 11, 13, 31, 33);
  // Fill every reachable plot around the two stations with shops and offices.
  for (const i of network(city.cells)(76)) {
    if (city.land[i] === "grass" && !city.cells[i] && city.stock.shop + city.stock.office) {
      city = add(city, city.stock.shop ? "shop" : "office", i);
    }
  }
  check(city, true);
  const score = evaluate(city.cells);
  assert(score.lots[76].points >= 100_000_000n);
  assert(score.total >= 1_000_000_000_000n);
  check(add(start, "road", 6));
  check(add(add(start, "park", 76), "home", ...adjacent[76]));
  city = add(start, "road", 76, 75, 77, 66, 86);
  for (const i of indices) {
    if (city.land[i] === "grass" && !city.cells[i])
      city = add(
        city,
        buildings.find((b) => city.stock[b]),
        i,
      );
  }
  check(city);
  assert.equal(awards.length, 19);
  assert.equal(awardIndex.flatMap((g) => g[1]).filter((row) => row[3]).length, 3);
  assert.equal(new Set(awards.map((a) => a.key)).size, 19);
  assert.deepEqual(results, new Set(awards.map((a) => a.id)));
});

test("backups validate the entire file and preserve distinct album entries on repeat import", () => {
  const draft = pack(add(start, "home", 4));
  const entry = { ...draft, points: "10", time: 1700000000000, name: "<街>" };
  const payload = { format, draft, album: [entry], settings: defaults, awards: ["first"] };
  const read = (patch) => parseBackup(JSON.stringify({ ...payload, ...patch }));
  assert.deepEqual(read({}).draft, restore(draft));
  for (const patch of [
    { format: "other" },
    { draft: { ...draft, cells: ["home"] } },
    { album: [entry, {}] },
    { settings: { ...defaults, theme: "unknown" } },
    { settings: { ...defaults, popup: "false" } },
    { awards: ["unknown"] },
    { awards: ["__proto__"] },
  ])
    assert.equal(read(patch), undefined);
  const later = { ...entry, time: entry.time + 100 };
  assert.deepEqual(mergeAlbum([entry], [entry, later, later]), [later, entry]);
});
