import { SnapshotHistory } from "@simpludify/history";
import { place, type City, type Tool } from "./board.ts";

export class Session {
  // All edits copy the cells and stock. Terrain is shared between snapshots.
  private readonly history = new SnapshotHistory<City>(1001, (value) => value);

  constructor(initial: City) {
    this.history.record(initial);
  }

  get city() {
    return this.history.current!;
  }
  get canUndo() {
    return this.history.canUndo;
  }
  get canRedo() {
    return this.history.canRedo;
  }

  edit(at: number, tool: Tool) {
    this.replace(place(this.city, at, tool));
  }

  // Restart and album restore are edits too, so a map change is reversible.
  replace(next: City) {
    if (next !== this.city) this.history.record(next);
  }

  undo() {
    this.history.undo();
  }
  redo() {
    this.history.redo();
  }
}
