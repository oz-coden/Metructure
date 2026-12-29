import { test } from "node:test";
import assert from "node:assert/strict";
import { createCity, place } from "../src/game/board.ts";
import { pack } from "../src/game/save.ts";
import { evaluate } from "../src/game/score.ts";
import { importCities, readAlbum } from "../src/storage.ts";

test("legacy albums are merged atomically and a saved draft is not duplicated", (t) => {
  const house = place(createCity(4817), 4, "home");
  const park = place(house, 5, "park");
  const entry = { ...pack(house), name: "初めの街", time: 1, points: "10" };
  const backup = {
    format: "metructure.v1",
    album: [entry, entry],
    draft: pack(house),
  };
  let raw = null;
  const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: () => raw,
      setItem(key, value) {
        assert.equal(key, "metructure.v1.album");
        raw = value;
      },
    },
  });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, "localStorage", original);
    else delete globalThis.localStorage;
  });
  assert.equal(importCities(backup), 1);
  assert.equal(importCities(backup), 0);
  const legacy = { ...backup, draft: pack(park), album: [] };
  assert.equal(importCities(legacy), 1);
  assert.equal(importCities(legacy), 0);
  const [draft, saved] = readAlbum();
  assert.equal(draft.points, evaluate(park.cells).total.toString());
  assert.deepEqual(saved, entry);
  const prior = raw;
  assert.throws(() => importCities({ ...backup, format: "other" }));
  assert.throws(() => importCities({ ...backup, album: [{ ...entry, name: "別の街" }, {}] }));
  assert.throws(() => importCities({ ...backup, album: [{ ...entry, time: 2 }], draft: {} }));
  assert.equal(raw, prior);
});
