import {
  HAND_SIZE,
  SIDE,
  indexAt,
  onBoard,
  remaining,
  type City,
  type Tool,
} from "./game/board.ts";
import { Session } from "./game/session.ts";
import { preview, type Preview } from "./game/preview.ts";
import { evaluate } from "./game/score.ts";
import { readDraft, writeDraft } from "./storage.ts";
import { createWorld } from "./view/world.ts";
import { dialogs, randomMap } from "./view/dialogs.ts";
import { describe } from "./view/details.ts";
import { byKey, format, get, initIcons, notify, palette } from "./view/ui.ts";
import { trackAwards } from "./view/awards.ts";
import { setupSettings, setupTransfer } from "./view/settings.ts";
import { setupFullscreen } from "./view/fullscreen.ts";
import "./style.css";

async function start() {
  initIcons();
  const abort = new AbortController();
  const { signal } = abort;
  let redraw: (() => void) | undefined;
  const settings = setupSettings(signal, () => redraw?.());
  const awards = trackAwards(signal, settings.state);
  setupFullscreen(signal);
  let initial: City | undefined;
  let saveEnabled = true;
  try {
    initial = readDraft();
  } catch {
    saveEnabled = false;
    notify("作業中の街を読み込めなかったため、自動保存を停止しました。");
  }
  const game = new Session(initial ?? randomMap());
  let score = evaluate(game.city.cells);
  let tool: Tool = "home";
  let cursor = -1;
  let tapped = -1;
  let keyboard = false;
  let plan: Preview | undefined;
  const map = get("#world");
  const world = await createWorld(map, {
    point(at) {
      if (cursor === at && !keyboard && tapped === -1) return;
      show(at);
    },
    click(at, touch) {
      if (touch && settings.state.confirmTap && tapped !== at) {
        show(at, true);
        return;
      }
      show(at);
      commit();
    },
    leave() {
      if (!keyboard && tapped === -1) show(-1);
    },
  });

  const draw = () =>
    world.draw(
      game.city,
      plan,
      document.documentElement.dataset.theme === "dark",
      settings.state.links,
    );
  redraw = () => {
    draw();
    if (plan) describe(tool, plan, tapped !== -1, false, settings.state.popup);
  };

  function show(at: number, touch = false, keys = false) {
    cursor = at;
    tapped = touch ? at : -1;
    keyboard = keys;
    plan = onBoard(at) ? preview(game.city, score, at, tool) : undefined;
    draw();
    describe(tool, plan, touch, false, settings.state.popup);
    map.classList.toggle("blocked", !!plan?.reason && plan.reason !== "unchanged");
  }

  function commit() {
    if (!plan || plan.reason) return;
    const placed = plan;
    const keepFocus = keyboard;
    game.replace(placed.next);
    refresh();
    if (keepFocus) show(placed.at, false, true);
    describe(tool, placed, false, true);
  }

  function select(value: Tool) {
    tool = value;
    updateTools(game.city.stock, tool);
    show(tapped === -1 ? cursor : -1, false, keyboard);
  }

  const updateTools = palette(select);
  const undo = get<HTMLButtonElement>("#undo");
  const redo = get<HTMLButtonElement>("#redo");

  function refresh(initial = false) {
    const city = game.city;
    score = evaluate(city.cells);
    awards.check(city, score, false, initial);
    const value = format(score.total);
    const output = get("#score");
    output.textContent = value;
    output.dataset.size = value.length > 16 ? "long" : value.length > 8 ? "medium" : "normal";
    get("#number").textContent = "#" + city.seed;
    get("#left").textContent = String(remaining(city));
    get<HTMLButtonElement>("#finish").disabled = remaining(city) === HAND_SIZE;
    undo.disabled = !game.canUndo;
    redo.disabled = !game.canRedo;
    updateTools(city.stock, tool);
    show(-1);
    if (saveEnabled) {
      try {
        writeDraft(city);
        return true;
      } catch {
        notify("自動保存できません。ブラウザの保存設定と空き容量を確認してください。");
      }
    }
    return false;
  }

  const current = () => game.city;
  const replace = (next: City) => {
    game.replace(next);
    tool = "home";
    return refresh();
  };
  const controls = dialogs(current, replace, awards);
  setupTransfer(current, replace, awards, settings);
  undo.onclick = () => {
    game.undo();
    refresh();
  };
  redo.onclick = () => {
    game.redo();
    refresh();
  };

  const directions: Record<string, [number, number]> = {
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
  };
  window.addEventListener(
    "keydown",
    (e) => {
      if (e.isComposing || e.altKey || document.querySelector("dialog[open]")) return;
      const key = e.key.toLowerCase();
      if (e.ctrlKey || e.metaKey) {
        if (key === "z" || key === "y") {
          e.preventDefault();
          (e.shiftKey || key === "y" ? redo : undo).click();
        }
        return;
      }
      const choice = byKey(key);
      if (choice !== undefined) select(choice);
      else if (key === "r") controls.reset();
      else if (key === "escape") show(-1);
      else if (document.activeElement === world.surface) {
        const step = directions[e.key];
        if (step) {
          e.preventDefault();
          const at =
            cursor < 0
              ? 0
              : indexAt((cursor % SIDE) + step[0], Math.floor(cursor / SIDE) + step[1]);
          show(at >= 0 ? at : cursor, false, true);
        } else if (key === "enter" || key === " ") {
          e.preventDefault();
          if (!e.repeat) commit();
        }
      }
    },
    { signal },
  );
  world.surface.addEventListener(
    "focus",
    () => {
      if (world.surface.matches(":focus-visible") && cursor < 0) show(0, false, true);
    },
    { signal },
  );
  world.surface.addEventListener("blur", () => show(-1), { signal });
  const dispose = () => {
    abort.abort();
    world.dispose();
  };
  window.addEventListener(
    "pagehide",
    (e) => {
      if (!e.persisted) dispose();
    },
    { signal },
  );
  if (import.meta.hot) import.meta.hot.dispose(dispose);
  refresh(true);
  get("header").inert = false;
  get("#loading").hidden = true;
  get("main").setAttribute("aria-busy", "false");
}

start().catch((error) => {
  console.error(error);
  get("#loading").textContent =
    "マップを表示できません。WebGL が使えるブラウザで再読み込みしてください。";
});
