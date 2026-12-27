import { RandomManager, type RandomStream } from "@simpludify/random";

export const SIDE = 10;
export const SIZE = SIDE * SIDE;
export const HAND_SIZE = 80;
export const buildings = ["home", "shop", "factory", "office", "park", "road", "metro"] as const;
export type Building = (typeof buildings)[number];
export type Tool = Building | null;
export type Terrain = "grass" | "river" | "mountain";
export type Counts = Record<Building, number>;
export type Layout = readonly Tool[];
export interface City {
  readonly seed: number;
  readonly land: readonly Terrain[];
  readonly stock: Readonly<Counts>;
  readonly cells: Layout;
}

export function onBoard(i: number) {
  return Number.isInteger(i) && i >= 0 && i < SIZE;
}

export function indexAt(x: number, y: number) {
  return x < 0 || x >= SIDE || y < 0 || y >= SIDE ? -1 : y * SIDE + x;
}

export const indices = Array.from({ length: SIZE }, (_, i) => i);
export const adjacent = indices.map((i) => {
  const result: number[] = [];
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const n = indexAt((i % SIDE) + dx, Math.floor(i / SIDE) + dy);
      if (n !== i && onBoard(n)) result.push(n);
    }
  }
  return result;
});

export function counts(cells: Layout): Counts {
  const totals = { home: 0, shop: 0, factory: 0, office: 0, park: 0, road: 0, metro: 0 };
  for (const item of cells) if (item) totals[item]++;
  return totals;
}

function pick<T>(stream: RandomStream, pool: readonly T[]): T {
  return pool[Math.floor(stream.next() * pool.length)]!;
}

function terrain(stream: RandomStream): Terrain[] {
  const land = indices.map<Terrain>(() => "grass");
  const water = 10 + Math.floor(stream.next() * 6);
  const river = [pick(stream, indices)];
  land[river[0]!] = "river";
  const open = (n: number) => land[n] === "grass";
  while (river.length < water) {
    // Resume from a bank with room if the walk gets trapped.
    let current = river.at(-1)!;
    if (!adjacent[current]!.some(open)) {
      current = pick(
        stream,
        river.filter((n) => adjacent[n]!.some(open)),
      );
    }
    const next = pick(stream, adjacent[current]!.filter(open));
    land[next] = "river";
    river.push(next);
  }
  for (let used = water; used < SIZE - HAND_SIZE; used++) {
    land[pick(stream, indices.filter(open))] = "mountain";
  }
  return land;
}

function hand(stream: RandomStream): Counts {
  const stock = { home: 10, shop: 5, factory: 5, office: 5, park: 2, road: 10, metro: 2 };
  const choices = buildings.filter((type) => type !== "metro");
  for (let i = Object.values(stock).reduce((a, b) => a + b); i < HAND_SIZE; i++) {
    stock[pick(stream, choices)]++;
  }
  return stock;
}

export function createCity(seed: number): City {
  const random = new RandomManager(seed);
  const land = terrain(random.stream("terrain"));
  const stock = hand(random.stream("hand"));
  random.dispose();
  return { seed, land, stock, cells: indices.map(() => null) };
}

export function remaining(city: City) {
  return Object.values(city.stock).reduce((a, b) => a + b);
}

type Restriction = "outside" | "mountain" | "river" | "unchanged" | "empty";
export function blocked(city: City, at: number, tool: Tool): Restriction | null {
  if (!onBoard(at)) return "outside";
  if (city.land[at] === "mountain") return "mountain";
  if (tool && city.land[at] === "river" && tool !== "road") return "river";
  if (city.cells[at] === tool) return "unchanged";
  if (tool && city.stock[tool] < 1) return "empty";
  return null;
}

/** The same edit creates the preview and the committed state. No-op edits preserve identity. */
export function place(city: City, at: number, tool: Tool): City {
  if (blocked(city, at, tool)) return city;
  const cells = [...city.cells];
  const stock = { ...city.stock };
  const previous = cells[at];
  if (previous) stock[previous]++;
  if (tool) stock[tool]--;
  cells[at] = tool;
  return { ...city, cells, stock };
}
