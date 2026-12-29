import { awards, earned, groups } from "../game/awards.ts";
import type { City } from "../game/board.ts";
import { restore, type Entry } from "../game/save.ts";
import type { Score } from "../game/score.ts";
import { readAlbum } from "../storage.ts";
import { get, notify } from "./ui.ts";

export function trackAwards(signal: AbortSignal, settings: { alerts: boolean }) {
  const unlocked = new Set<string>();
  let temporary = false;
  const read = () => {
    try {
      for (const a of awards) {
        if (localStorage.getItem(a.key) === "1") unlocked.add(a.id);
      }
    } catch {
      temporary = true;
    }
  };
  read();

  function updateCounter() {
    const progress = unlocked.size + " / " + awards.length;
    get("#award-count").textContent = progress;
    get("#awards").setAttribute("aria-label", "実績 " + progress + " 獲得");
    if (document.querySelector("dialog[open] #award-list")) displayList();
  }
  function unlock(matched: typeof awards, silent = false) {
    const fresh = matched.filter((a) => !unlocked.has(a.id));
    if (!fresh.length) return;
    for (const a of fresh) {
      unlocked.add(a.id);
      try {
        // Independent flags avoid lost updates from another tab or an older draft.
        localStorage.setItem(a.key, "1");
      } catch {
        temporary = true;
      }
    }
    updateCounter();
    if (!silent && settings.alerts) {
      const extra = fresh.length > 1 ? "　ほか" + (fresh.length - 1) + "件" : "";
      notify("実績解除　" + fresh[0]!.name + extra, true);
    }
  }

  function displayList() {
    const total = awards.length;
    const list = get("#award-list");
    list.innerHTML = `
      <div class="award-progress">
        <strong>${unlocked.size === total ? "全実績を獲得！" : "獲得した実績"}</strong>
        <b>${unlocked.size} / ${total}</b>
        <progress value="${unlocked.size}" max="${total}" aria-label="実績の獲得数"></progress>
      </div>
      ${temporary ? '<p class="error">実績を保存できないため、新しい実績はこのページを閉じると消えます。</p>' : ""}
      ${groups
        .map(
          (group) => `
        <section><h3>${group.name}<small>${group.items.filter((a) => unlocked.has(a.id)).length} / ${group.items.length}</small></h3>
        <ul>${group.items
          .map((a) => {
            const done = unlocked.has(a.id);
            const hidden = group.secret && !done;
            return `<li class="${done ? "unlocked" : ""}">
            <span class="medal" aria-label="${done ? "獲得済み" : "未獲得"}" role="img">${done ? "✓" : hidden ? "?" : ""}</span>
            <div><strong>${hidden ? "？？？" : a.name}</strong><p>${hidden ? "隠し実績" : a.hint}</p></div>
          </li>`;
          })
          .join("")}</ul></section>`,
        )
        .join("")}`;
  }

  // Recover achievements from validated layouts, never from a stored score or a preview.
  function importRecords(ids: string[], entries: Entry[]) {
    unlock(
      awards.filter((a) => ids.includes(a.id)),
      true,
    );
    for (const entry of entries) {
      unlock(earned(restore(entry)!, undefined, true), true);
    }
  }
  try {
    importRecords([], readAlbum());
  } catch {
    // An unreadable album must not prevent the current map from loading.
  }
  updateCounter();
  window.addEventListener(
    "storage",
    (e) => {
      if (!e.key || awards.some((a) => a.key === e.key)) {
        read();
        updateCounter();
      }
    },
    { signal },
  );
  return {
    displayList,
    ids: () => [...unlocked],
    canSave: () => !temporary,
    importRecords,
    check(city: City, score: Score, recorded = false, silent = false) {
      unlock(earned(city, score, recorded), silent);
    },
  };
}
