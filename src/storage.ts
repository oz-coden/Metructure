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
  writeAlbum([entry, ...readAlbum()]);
}

export function writeAlbum(entries: Entry[]) {
  localStorage.setItem(ALBUM, JSON.stringify(entries));
}
