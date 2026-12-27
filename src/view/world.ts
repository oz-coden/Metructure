import {
  Actor,
  Aspect,
  Game,
  PointerCancel,
  PointerClick,
  PointerDown,
  PointerMove,
  PointerUp,
  Renderable,
  Transform,
  type PointerInfo,
  type SceneContext,
} from "@simpludify/web";
import { adjacent, indexAt, indices, SIDE, type City } from "../game/board.ts";
import type { Preview } from "../game/preview.ts";
import { feature, frames, ground, icons, markers } from "./sprites.ts";

const TILE = 100;
const size = SIDE * TILE;
interface Controls {
  point: (at: number) => void;
  click: (at: number, touch: boolean) => void;
  leave: () => void;
}

function cellAt({ world, inside }: PointerInfo) {
  if (!inside) return -1;
  return indexAt(Math.floor(world.x / TILE), Math.floor(world.y / TILE));
}

function connect(scene: SceneContext, controls: Controls) {
  const { events } = scene.pointer;
  const starts = new Map<number, number>();
  events.on(
    PointerMove,
    (p) => {
      if (p.pointerType === "mouse") controls.point(cellAt(p));
    },
    scene.scene,
  );
  events.on(
    PointerDown,
    (p) => {
      if (p.button === 0) starts.set(p.pointerId, cellAt(p));
    },
    scene.scene,
  );
  events.on(PointerCancel, (p) => starts.delete(p.pointerId), scene.scene);
  events.on(
    PointerUp,
    (p) => {
      if (!p.inside || cellAt(p) !== starts.get(p.pointerId)) starts.delete(p.pointerId);
      if (!p.inside) controls.leave();
    },
    scene.scene,
  );
  events.on(
    PointerClick,
    (p) => {
      const at = cellAt(p);
      if (at >= 0 && starts.get(p.pointerId) === at) controls.click(at, p.pointerType !== "mouse");
      starts.delete(p.pointerId);
    },
    scene.scene,
  );
}

function layer(scene: SceneContext, zIndex: number) {
  return indices.map((i) => {
    const actor = scene.add(new Actor({ id: `cell-${i}-layer-${zIndex}` }));
    actor.add(
      new Transform({ x: ((i % SIDE) + 0.5) * TILE, y: (Math.floor(i / SIDE) + 0.5) * TILE }),
    );
    return actor.add(
      new Renderable({
        width: TILE,
        height: TILE,
        source: frames.get(icons.home)!,
        zIndex,
        visible: false,
      }),
    );
  });
}

function paint(view: Renderable, url?: string, opacity = 1) {
  view.visible = !!url;
  if (!url) return;
  view.source = frames.get(url)!;
  view.opacity = opacity;
}

function marker(i: number, plan?: Preview) {
  if (!plan) return;
  if (i === plan.at) {
    return plan.reason && plan.reason !== "unchanged" ? markers.blocked : markers.hover;
  }
  if (plan.connected.has(i)) return adjacent[plan.at]!.includes(i) ? markers.link : markers.remote;
}

function makeBoard(scene: SceneContext) {
  const terrain = layer(scene, 0);
  const objects = layer(scene, 1);
  const highlights = layer(scene, 2);
  let lastLand: City["land"] | undefined;
  return (city: City, plan?: Preview) => {
    const draft = plan?.next ?? city;
    for (const i of indices) {
      if (lastLand !== city.land) paint(terrain[i]!, ground(city, i));
      const ghost = plan?.at === i && draft !== city;
      const image = ghost && !draft.cells[i] ? feature(city, i) : feature(draft, i);
      paint(objects[i]!, image, ghost ? (draft.cells[i] ? 0.65 : 0.25) : 1);
      paint(highlights[i]!, marker(i, plan));
    }
    lastLand = city.land;
  };
}

// No simulation advances between edits. Coalesce changes into the next
// Simpludify frame instead of redrawing the same 100 cells on every vsync.
function boardClock() {
  let pending: number | undefined;
  let tick: ((time: number) => void) | undefined;
  const invalidate = () => {
    if (pending !== undefined || !tick) return;
    pending = requestAnimationFrame((time) => {
      pending = undefined;
      const run = tick;
      tick = undefined;
      run?.(time);
    });
  };
  return {
    invalidate,
    request(callback: (time: number) => void) {
      tick = callback;
      return 1; // GameClock owns a single outstanding request.
    },
    cancel() {
      if (pending !== undefined) cancelAnimationFrame(pending);
      tick = undefined;
      pending = undefined;
    },
  };
}

export async function createWorld(parent: HTMLElement, controls: Controls) {
  const clock = boardClock();
  const game = new Game<"map">({
    frames: clock,
    parent,
    aspect: Aspect.Fit,
    resolution: { width: size, height: size },
    pixelRatio: Math.min(devicePixelRatio, 2),
    tokens: { background: "#aed38a" },
  });
  const surface = game.element;
  surface.setAttribute("aria-label", "街のマップ。矢印キーでマスを選び、Enter で配置します。");
  surface.setAttribute("role", "application");
  surface.setAttribute("aria-describedby", "details");
  let draw!: ReturnType<typeof makeBoard>;
  game.scene("map", (scene) => {
    const render = makeBoard(scene);
    draw = (city, plan) => {
      render(city, plan);
      clock.invalidate();
    };
    document.addEventListener("visibilitychange", clock.invalidate, { signal: scene.signal });
    window.addEventListener("pageshow", clock.invalidate, { signal: scene.signal });
    connect(scene, controls);
    surface.addEventListener(
      "pointerleave",
      (e) => {
        if (e.pointerType === "mouse") controls.leave();
      },
      { signal: scene.signal },
    );
  });
  try {
    await game.run("map");
  } catch (error) {
    game.dispose();
    throw error;
  }
  return { draw, surface, dispose: () => game.dispose() };
}
