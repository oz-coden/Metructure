import { awards } from "./awards.ts";
import { isEntry, restore, type Entry, type Plan } from "./save.ts";

export const defaults = {
  theme: "auto" as "auto" | "light" | "dark",
  links: true,
  popup: true,
  alerts: true,
  confirmTap: true,
};
export type Preferences = typeof defaults;
export const switches = ["links", "popup", "alerts", "confirmTap"] as const;

export function preferences(value: unknown): Preferences | undefined {
  if (!value || typeof value !== "object" || !("theme" in value)) return;
  const { theme } = value;
  if (theme !== "light" && theme !== "dark" && theme !== "auto") return;
  const result = { ...defaults, theme } as Preferences;
  for (const key of switches) {
    const flag = (value as Record<string, unknown>)[key];
    if (typeof flag !== "boolean") return;
    result[key] = flag;
  }
  return result;
}

export const format = "metructure.backup.v1";
export interface Backup {
  format: typeof format;
  draft: Plan;
  album: Entry[];
  awards: string[];
  settings: Preferences;
}

export function parseBackup(json: string) {
  const data: Partial<Backup> | null = JSON.parse(json);
  if (!data || data.format !== format) return;
  const draft = restore(data.draft);
  const settings = preferences(data.settings);
  if (!draft || !settings || !Array.isArray(data.album) || !data.album.every(isEntry)) return;
  if (!Array.isArray(data.awards) || !data.awards.every((id) => awards.some((a) => a.id === id)))
    return;
  return { draft, settings, album: data.album, awards: data.awards };
}

// Import only the documented fields. Two towns with the same name may be different records.
export function mergeAlbum(current: Entry[], imported: Entry[]): Entry[] {
  const seen = new Set<string>();
  const result: Entry[] = [];
  for (const { seed, cells, time, points, name } of [...current, ...imported]) {
    const entry = { seed, cells, time, points, name };
    const key = JSON.stringify(entry);
    if (!seen.has(key)) result.push(entry);
    seen.add(key);
  }
  return result.sort((a, b) => b.time - a.time);
}
