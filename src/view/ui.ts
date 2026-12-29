import { labels } from "./scoring.ts";
import { buildings, type Building, type Tool } from "../game/board.ts";
import { icons } from "./sprites.ts";

const lines = {
  help: '<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 4 3q-1 .4-1 2m0 3h.01"/>',
  album: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 3v18m4-13h4m-4 4h2"/>',
  trophy:
    '<path d="M6 3h12v5c0 5-3 8-6 8s-6-3-6-8zM6 5H2c0 5 2 7 5 7m11-7h4q0 7-5 7M12 16v5m-4 0h8"/>',
  expand: '<path d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5"/>',
  shrink: '<path d="M4 9h5V4m6 0v5h5M4 15h5v5m6 0v-5h5"/>',
  sliders:
    '<path d="M3 6h8m6 0h4M3 12h3m6 0h9M3 18h10m6 0h2"/><circle cx="14" cy="6" r="2.5"/><circle cx="9" cy="12" r="2.5"/><circle cx="16" cy="18" r="2.5"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  star: '<path fill="#ffc651" stroke="#d59132" d="M12 2l3 6.4 7 1-5 4.9 1.2 7L12 18l-6.2 3.3 1.2-7-5-4.9 7-1Z"/>',
  stack: '<path d="M12 3L2 8l10 5 10-5Z M2 12l10 5 10-5M2 16l10 5 10-5"/>',
  flag: '<path d="M5 22V4q4-3 8-1t8 0v11q-4 2-8 0t-8 1"/>',
  close: '<path d="M6 6l12 12M6 18L18 6"/>',
  undo: '<path d="M9 5L3 11l6 6M3 11h11q7 0 7 8"/>',
  redo: '<path d="M15 5l6 6-6 6m6-6H10q-7 0-7 8"/>',
  bulb: '<path d="M9 17c0-4-4-4-4-9a7 7 0 1 1 14 0c0 5-4 5-4 9ZM10 21h4"/>',
  map: '<path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3ZM9 3v15m6-12v15"/>',
};

export function get<T extends HTMLElement = HTMLElement>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error("Missing " + selector);
  return element;
}

export function initIcons() {
  for (const el of document.querySelectorAll<HTMLElement>("[data-icon]")) {
    const path = lines[el.dataset.icon as keyof typeof lines];
    el.setAttribute("aria-hidden", "true");
    el.innerHTML = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`;
  }
}

export const tools: Tool[] = [...buildings, null];
export function byKey(key: string): Tool | undefined {
  return key === "0" ? null : buildings[Number(key) - 1];
}

export function palette(select: (tool: Tool) => void) {
  const root = get("#tools");
  const items = tools.map((tool, index) => {
    const key = tool ?? "remove";
    const button = document.createElement("button");
    const shortcut = String(tool ? index + 1 : 0);
    button.className = "tile";
    button.dataset.tool = key;
    button.setAttribute("aria-keyshortcuts", shortcut);
    button.innerHTML = `<img alt=""><span>${labels[key]}</span><kbd>${shortcut}</kbd><b></b>`;
    button.querySelector("img")!.src = icons[key];
    button.addEventListener("click", () => select(tool));
    root.append(button);
    return { button, tool, count: button.querySelector("b")! };
  });
  return (stock: Record<Building, number>, selected: Tool) => {
    for (const { button, tool, count } of items) {
      button.setAttribute("aria-pressed", String(selected === tool));
      button.classList.toggle("spent", !!tool && !stock[tool]);
      count.textContent = tool ? String(stock[tool]) : "";
      const name = labels[tool ?? "remove"];
      button.setAttribute("aria-label", tool ? `${name} 残り${stock[tool]}枚` : name);
    }
  };
}

export function format(value: bigint) {
  return value.toLocaleString("ja-JP");
}
export function signed(value: bigint) {
  return (value >= 0n ? "+" : "") + format(value);
}

let timer = 0;
export function notify(message: string, trophy = false) {
  const notice = get("#notice");
  get("#notice span").textContent = message;
  get("#notice i").hidden = !trophy;
  notice.hidden = false;
  window.clearTimeout(timer);
  timer = window.setTimeout(() => {
    notice.hidden = true;
  }, 4000);
}
