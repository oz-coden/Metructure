import {
  Actor,
  Aspect,
  Game,
  Grid,
  PointerCancel,
  PointerClick,
  PointerDown,
  PointerMove,
  PointerUp,
  Renderable,
  RenderMode,
  Tilemap,
  Transform,
  type PointerInfo,
  type SceneContext,
} from "@simpludify/web";
import { adjacent, indexAt, indices, SIDE, type City } from "../game/board.ts";
import type { Preview } from "../game/preview.ts";
import { feature, ground, icons, markers, nightMarkers, sheet } from "./sprites.ts";

const TILE = 100;
const size = SIDE * TILE;
interface Controls {
  point: (at: number) => void;
  click: (at: number, touch: boolean) => void;
  leave: () => void;
}

function connect(scene: SceneContext, controls: Controls, terrain: Tilemap<string>) {
  function cellAt({ world, inside }: PointerInfo) {
    if (!inside) return -1;
    const tile = terrain.worldToTile(world.x, world.y);
    return tile ? indexAt(tile.x, tile.y) : -1;
  }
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
  return new Tilemap({
    sheet,
    tiles: new Grid(SIDE, SIDE, null),
    tileWidth: TILE,
    tileHeight: TILE,
    zIndex,
  }).place(scene.scene);
}

function marker(i: number, plan: Preview | undefined, dark: boolean, links: boolean) {
  if (!plan) return;
  const colors = dark ? nightMarkers : markers;
  if (i === plan.at) {
    return plan.reason && plan.reason !== "unchanged" ? colors.blocked : colors.hover;
  }
  if (links && plan.connected.has(i))
    return adjacent[plan.at]!.includes(i) ? colors.link : colors.remote;
}

function makeBoard(scene: SceneContext, controls: Controls) {
  const terrain = layer(scene, 0);
  const objects = layer(scene, 1);
  const highlights = layer(scene, 3);
  connect(scene, controls, terrain);

  // Only the tile being placed or removed needs independent opacity.
  const ghost = scene.add(new Actor({ id: "preview" }));
  const position = ghost.add(new Transform());
  const image = ghost.add(
    new Renderable({
      width: TILE,
      height: TILE,
      source: sheet.get(icons.home),
      zIndex: 2,
      visible: false,
    }),
  );

  let lastLand: City["land"] | undefined;
  let lastDark: boolean | undefined;
  return (city: City, plan: Preview | undefined, dark: boolean, links: boolean) => {
    const draft = plan?.next ?? city;
    const previewAt = plan && draft !== city ? plan.at : -1;
    image.visible = previewAt >= 0;
    for (const i of indices) {
      const x = i % SIDE;
      const y = Math.floor(i / SIDE);
      if (lastLand !== city.land || lastDark !== dark) terrain.set(x, y, ground(city, i, dark));
      highlights.set(x, y, marker(i, plan, dark, links) ?? null);
      if (i === previewAt) {
        const center = terrain.tileToWorld(x, y, { center: true });
        position.x = center.x;
        position.y = center.y;
        const removing = !draft.cells[i];
        image.source = sheet.get(feature(removing ? city : draft, i, dark)!);
        image.opacity = removing ? 0.25 : 0.65;
        objects.set(x, y, null);
      } else {
        // A preview can also change the shape of adjacent roads and bridges.
        objects.set(x, y, feature(draft, i, dark) ?? null);
      }
    }
    lastLand = city.land;
    lastDark = dark;
  };
}

export async function createWorld(parent: HTMLElement, controls: Controls) {
  const game = new Game<"map">({
    renderMode: RenderMode.EventDriven,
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
  let updateBoard!: ReturnType<typeof makeBoard>;
  game.scene("map", (scene) => {
    updateBoard = makeBoard(scene, controls);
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
  return {
    surface,
    draw(city: City, plan: Preview | undefined, dark: boolean, links: boolean) {
      updateBoard(city, plan, dark, links);
      // The palette, history and album can change the board outside the game surface.
      game.requestRender();
    },
    dispose: () => game.dispose(),
  };
}
