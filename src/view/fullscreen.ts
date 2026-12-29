import { get, notify } from "./ui.ts";

export function setupFullscreen(signal: AbortSignal) {
  const button = get<HTMLButtonElement>("#fullscreen");
  const root = document.documentElement;
  let expanded = false;
  // Play opts in to filling its viewport on browsers without iframe fullscreen.
  const frame = window.frameElement;
  function sync() {
    const active = document.fullscreenElement === root || expanded;
    root.classList.toggle("wide", active);
    if (frame?.hasAttribute("data-expandable")) frame.toggleAttribute("data-expanded", expanded);
    button.setAttribute("aria-pressed", String(active));
    button.title = expanded ? "拡大表示を解除" : active ? "全画面を終了" : "全画面表示";
    button.setAttribute("aria-label", button.title);
  }
  function reset() {
    expanded = false;
    sync();
  }
  button.addEventListener(
    "click",
    async () => {
      button.disabled = true;
      try {
        if (document.fullscreenElement === root) {
          await document.exitFullscreen().catch(() => {});
        } else if (expanded) {
          expanded = false;
        } else {
          try {
            await root.requestFullscreen({ navigationUI: "hide" });
          } catch {
            expanded = true;
            notify("全画面を使えないため、ブラウザ内で拡大します");
          }
        }
      } finally {
        button.disabled = false;
        sync();
      }
    },
    { signal },
  );
  document.addEventListener("fullscreenchange", reset, { signal });
  window.addEventListener(
    "keydown",
    (e) => {
      if (e.key === "Escape" && expanded && !document.querySelector("dialog[open]")) reset();
    },
    { signal },
  );
  window.addEventListener("pagehide", reset, { signal });
  signal.addEventListener("abort", reset, { once: true });
  sync();
}
