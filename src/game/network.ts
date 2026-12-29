import { adjacent, indices, type Layout } from "./board.ts";

// The initial neighbours can extend reach by one road. A second road in
// that extension is reachable, but does not start a flood fill.
export function localReach(cells: Layout, origin: number) {
  const near = adjacent[origin]!;
  const reached = new Set(near);
  for (const cell of near) {
    if (cells[cell] === "road") {
      for (const next of adjacent[cell]!) reached.add(next);
    }
  }
  return reached;
}

/** Resolve each remote station's exit once for an entire board evaluation. */
export function network(cells: Layout) {
  const stations = indices
    .filter((i) => cells[i] === "metro")
    .map((i) => ({ i, exits: localReach(cells, i) }));
  return (origin: number) => {
    const reached = localReach(cells, origin);
    const entrances = stations.filter(({ i }) => reached.has(i));
    if (entrances.length > 0) {
      for (const station of stations) {
        if (entrances.includes(station)) continue;
        for (const exit of station.exits) reached.add(exit);
      }
    }
    reached.delete(origin);
    return reached;
  };
}
