import { blocked, place, type City, type Tool } from "./board.ts";
import { evaluate, type Score } from "./score.ts";

export function preview(city: City, score: Score, at: number, tool: Tool) {
  const reason = blocked(city, at, tool);
  const next = place(city, at, tool);
  const after = city === next ? score : evaluate(next.cells, score.rules);
  const beforeLot = score.lots[at];
  const lot = after.lots[at];
  const delta = after.total - score.total;
  const elsewhere = delta - (lot?.points ?? 0n) + (beforeLot?.points ?? 0n);
  const connected = new Set((lot ?? beforeLot)?.connected);
  // A new road or station can change a lot beyond its own neighbourhood.
  after.lots.forEach((other, i) => {
    if (at !== i && other?.points !== score.lots[i]?.points) connected.add(i);
  });
  return { at, reason, next, after, delta, elsewhere, lot, beforeLot, connected };
}

export type Preview = ReturnType<typeof preview>;
