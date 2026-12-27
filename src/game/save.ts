import { buildings, createCity, indices, place, SIZE, type City, type Layout } from "./board.ts";

export interface Plan {
  readonly seed: number;
  readonly cells: Layout;
}

export interface Entry extends Plan {
  readonly name: string;
  readonly points: string;
  readonly time: number;
}

export function pack({ seed, cells }: City): Plan {
  return { seed, cells };
}

// Rebuild the inventory and scores instead of trusting derived values in storage.
export function restore(value: unknown): City | undefined {
  if (!value || typeof value !== "object" || !("seed" in value) || !("cells" in value)) return;
  const { seed, cells } = value;
  if (typeof seed !== "number" || !Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) return;
  if (!Array.isArray(cells) || cells.length !== SIZE) return;
  let city = createCity(seed);
  for (const i of indices) {
    const tool = cells[i];
    if (tool === null) continue;
    if (!buildings.includes(tool)) return;
    const next = place(city, i, tool);
    if (next === city) return;
    city = next;
  }
  return city;
}

export function isEntry(item: unknown): item is Entry {
  return (
    !!item &&
    typeof item === "object" &&
    "name" in item &&
    "time" in item &&
    "points" in item &&
    typeof item.points === "string" &&
    /^-?\d{1,128}$/.test(item.points) &&
    typeof item.name === "string" &&
    item.name.length > 0 &&
    item.name.length <= 32 &&
    typeof item.time === "number" &&
    Number.isFinite(new Date(item.time).valueOf()) &&
    !!restore(item)
  );
}
