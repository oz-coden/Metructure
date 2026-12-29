import {
  defaults,
  format,
  mergeAlbum,
  parseBackup,
  preferences,
  switches,
  type Backup,
  type Preferences,
} from "../game/backup.ts";
import type { City } from "../game/board.ts";
import { pack } from "../game/save.ts";
import { readAlbum, writeAlbum } from "../storage.ts";
import type { trackAwards } from "./awards.ts";
import { get } from "./ui.ts";

const key = "metructure.v1.settings";

function host() {
  if (window.parent === window) return;
  try {
    const parent = window.parent;
    if (parent.document.documentElement.dataset.theme) return parent;
  } catch {
    // Cross-origin frames use the device setting.
  }
}

export function setupSettings(signal: AbortSignal, redraw: () => void) {
  const dialog = get<HTMLDialogElement>("#preferences");
  const play = host();
  const media = matchMedia("(prefers-color-scheme: dark)");
  const select = get<HTMLSelectElement>("#theme");
  const status = get("#prefStatus");
  const state = { ...defaults };
  if (play) select.options[0]!.textContent = "自動（Play に合わせる）";

  function apply() {
    const inherited =
      play?.document.documentElement.dataset.theme ?? (media.matches ? "dark" : "light");
    const dark = (state.theme === "auto" ? inherited : state.theme) === "dark";
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    get<HTMLMetaElement>('meta[name="theme-color"]').content = dark ? "#10232b" : "#f6f5ec";
    select.value = state.theme;
    for (const name of switches) get<HTMLInputElement>("#" + name).checked = state[name];
    redraw();
  }
  function read() {
    try {
      Object.assign(
        state,
        preferences(JSON.parse(localStorage.getItem(key) ?? "null")) ?? defaults,
      );
    } catch {
      // Controls remain usable without browser storage.
    }
    apply();
  }
  function save(next: Preferences) {
    Object.assign(state, next);
    apply();
    try {
      localStorage.setItem(key, JSON.stringify(state));
      status.textContent = "";
      return true;
    } catch {
      status.textContent = "設定はこのページを閉じるまで有効です。";
      return false;
    }
  }
  const change = () => {
    for (const name of switches) state[name] = get<HTMLInputElement>("#" + name).checked;
    save({ ...state, theme: select.value as Preferences["theme"] });
  };
  select.onchange = change;
  for (const name of switches) get<HTMLInputElement>("#" + name).onchange = change;
  media.addEventListener("change", apply, { signal });
  play?.addEventListener("themeChanged", apply, { signal });
  window.addEventListener(
    "storage",
    (e) => {
      if (e.key === key || e.key === null) read();
    },
    { signal },
  );
  window.addEventListener("pageshow", apply, { signal });
  read();

  const tabs = dialog.querySelectorAll<HTMLButtonElement>("#settingsSwitch button");
  for (const item of tabs)
    item.onclick = () => {
      for (const tab of tabs) {
        tab.setAttribute("aria-pressed", String(tab === item));
        get("#" + tab.getAttribute("aria-controls")).hidden = tab !== item;
      }
      get(".sheet-body").scrollTop = 0;
    };
  get("#close-settings").onclick = () => dialog.close();
  get("#settings").onclick = () => dialog.showModal();
  get("#licenses").textContent =
    document.querySelector("#third-party-notices")?.textContent ??
    "配布版に使用ライブラリの情報を収録しています。";
  return { state, save };
}

export function setupTransfer(
  current: () => City,
  replace: (city: City) => boolean,
  awards: ReturnType<typeof trackAwards>,
  settings: ReturnType<typeof setupSettings>,
) {
  const status = get("#backupStatus");
  const file = get<HTMLInputElement>("#backupFile");
  const button = get("#restore");
  const clear = () => {
    button.hidden = true;
    button.onclick = null;
    status.textContent = "";
    file.value = "";
  };
  get("#preferences").addEventListener("close", clear);
  get("#backupOut").onclick = () => {
    clear();
    try {
      const backup: Backup = {
        format,
        draft: pack(current()),
        album: readAlbum(),
        awards: awards.ids(),
        settings: settings.state,
      };
      const link = document.createElement("a");
      link.download = "Metructure-" + current().seed + ".json";
      link.href = URL.createObjectURL(
        new Blob([JSON.stringify(backup)], { type: "application/json" }),
      );
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 10000);
    } catch {
      status.textContent = "バックアップを作れませんでした。アルバムを確認してください。";
    }
  };
  get("#backupIn").onclick = () => {
    clear();
    file.click();
  };
  file.onchange = async () => {
    const selected = file.files?.[0];
    if (!selected) return;
    try {
      if (selected.size > 12 * 1024 * 1024) throw new Error("Large file");
      const data = parseBackup(await selected.text());
      if (file.files?.[0] !== selected) return;
      if (!data) throw new Error("Invalid backup");
      status.textContent = `編集中の街を #${data.draft.seed} に置き換え、設定を復元します。アルバム（${data.album.length}件）と実績（${data.awards.length}件）は今の記録に追加します。直前の街には「戻す」で戻れます。`;
      button.hidden = false;
      button.onclick = () => {
        try {
          writeAlbum(mergeAlbum(readAlbum(), data.album));
          const savedSettings = settings.save(data.settings);
          awards.importRecords(data.awards, data.album);
          const savedDraft = replace(data.draft);
          clear();
          status.textContent =
            savedDraft && savedSettings && awards.canSave()
              ? "街と設定を復元し、アルバムと実績をまとめました。"
              : "このページで復元しましたが、一部の記録を保存できません。保存設定と空き容量を確認してください。";
        } catch {
          status.textContent = "保存設定と空き容量を確認して、もう一度お試しください。";
        }
      };
    } catch {
      status.textContent = "Metructure のバックアップを読み込めませんでした。";
    }
  };
}
