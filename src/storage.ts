import { evaluate } from "./game/score.ts";
import { isEntry, pack, restore, type Entry } from "./game/save.ts";
import type { City } from "./game/board.ts";

const DRAFT = "metructure.v1.draft";
const ALBUM = "metructure.v1.album";

function read(key: string): unknown {
  const raw = localStorage.getItem(key);
  return raw === null ? undefined : JSON.parse(raw);
}

export function readDraft() {
  const data = read(DRAFT);
  if (data === undefined) return;
  const city = restore(data);
  if (!city) throw new Error("Invalid map");
  return city;
}

export function writeDraft(city: City) {
  localStorage.setItem(DRAFT, JSON.stringify(pack(city)));
}

export function readAlbum(): Entry[] {
  const entries = read(ALBUM);
  if (entries === undefined) return [];
  if (!Array.isArray(entries) || !entries.every(isEntry)) throw new Error("Invalid album");
  return entries;
}

export function record(city: City, name: string, total: bigint) {
  const entry = { ...pack(city), name, points: total.toString(), time: Date.now() };
  if (!isEntry(entry)) throw new Error("Invalid entry");
  localStorage.setItem(ALBUM, JSON.stringify([entry, ...readAlbum()]));
}

// Merge a user-selected backup into the album in one write. The active draft
// stays editable and the old site's storage is never modified.
export function importCities(data: unknown): number {
  if (
    !data ||
    typeof data !== "object" ||
    !("format" in data) ||
    data.format !== "metructure.v1" ||
    !("album" in data) ||
    !Array.isArray(data.album) ||
    !data.album.every(isEntry) ||
    !("draft" in data)
  )
    throw new Error("Invalid Metructure backup");

  const existing = readAlbum();
  const incoming: Entry[] = [];
  const key = (e: Entry) => JSON.stringify([e.seed, e.cells, e.name, e.points, e.time]);
  const seen = new Set(existing.map(key));
  for (const { seed, cells, name, points, time } of data.album) {
    const entry = { seed, cells, name, points, time };
    if (!seen.has(key(entry))) incoming.push(entry);
    seen.add(key(entry));
  }
  if (data.draft !== null) {
    const draft = restore(data.draft);
    if (!draft) throw new Error("Invalid draft");
    const same = (e: Entry) =>
      e.seed === draft.seed && e.cells.every((cell, i) => cell === draft.cells[i]);
    if (draft.cells.some(Boolean) && !existing.some(same) && !incoming.some(same)) {
      incoming.unshift({
        ...pack(draft),
        name: "移行した街 #" + draft.seed,
        points: evaluate(draft.cells).total.toString(),
        time: Date.now(),
      });
    }
  }
  if (incoming.length) localStorage.setItem(ALBUM, JSON.stringify([...incoming, ...existing]));
  return incoming.length;
}
