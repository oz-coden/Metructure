import { SIDE, type Tool } from "../game/board.ts";
import type { Preview } from "../game/preview.ts";
import { labels, tip } from "./scoring.ts";
import { format, get, signed } from "./ui.ts";

const message = {
  mountain: "山には建物を置けません。",
  river: "川に道路を置くと橋になります。",
  empty: "手札がありません。ほかの場所から撤去すると、もう一度使えます。",
  outside: "",
  unchanged: "",
};

export function describe(
  tool: Tool,
  plan?: Preview,
  touch = false,
  done = false,
  showPoints = true,
) {
  const subject = get("#subject");
  const hint = get("#hint");
  const change = get("#change");
  const label = labels[tool ?? "remove"];
  subject.textContent = label;
  hint.textContent = tip(tool ?? "remove");
  change.textContent = "";
  const popup = get("#float");
  popup.hidden = true;
  if (!plan) return;
  const { at, reason, lot, beforeLot, delta, elsewhere } = plan;
  const row = Math.floor(at / SIDE);
  const col = at % SIDE;
  const position = String.fromCharCode(65 + col) + (row + 1);
  subject.textContent = position + "　" + label;
  if (reason && reason !== "unchanged") {
    hint.textContent = message[reason];
    return;
  }
  if (beforeLot && !reason) {
    subject.textContent = position + "　" + labels[beforeLot.type] + " → " + label;
  }
  if (reason === "unchanged" && !lot) {
    hint.textContent = "このマスは空いています。";
    return;
  }
  const amount = signed(delta) + " pt";
  change.textContent = reason ? format(lot!.points) + " pt" : amount;
  const calc = lot
    ? `(${lot.base} ${signed(lot.bonus)}) × ${format(lot.multiplier)} = ${format(lot.points)}`
    : "";
  const effect = [
    calc,
    beforeLot && !reason ? `入替分 ${signed(-beforeLot.points)}` : "",
    !reason ? `周囲 ${signed(elsewhere)}` : "",
  ].filter(Boolean);
  hint.textContent = effect.join("　");
  if (!reason && !done && (touch || showPoints)) {
    popup.hidden = false;
    popup.textContent = touch ? "もう一度タップで確定" : amount;
    popup.style.left = `${Math.max(24, Math.min(76, (col + 0.5) * 10))}%`;
    popup.style.top = `${row === 0 ? 15 : row * 10 - 4}%`;
  }
}
