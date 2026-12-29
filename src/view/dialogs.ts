import { buildings, counts, createCity, HAND_SIZE, remaining, type City } from "../game/board.ts";
import { activeRules } from "../game/balance.ts";
import { labels, formula } from "./scoring.ts";
import { evaluate } from "../game/score.ts";
import { restore } from "../game/save.ts";
import { importCities, readAlbum, record } from "../storage.ts";
import { format, get, notify } from "./ui.ts";
import { icons } from "./sprites.ts";

const modal = get<HTMLDialogElement>("#modal");
const body = get("#body");

export function randomMap() {
  return createCity(crypto.getRandomValues(new Uint32Array(1))[0]!);
}

function open(title: string, html: string) {
  get("#heading").textContent = title;
  body.innerHTML = html;
  modal.showModal();
}

function guide() {
  open(
    "遊び方",
    `
    <p>手札から建物を選んで、好きなマスに置きましょう。残り枚数に関係なく、気に入った街はいつでもアルバムに残せます。</p>
    <h3>置く前に確かめる</h3>
    <p>マウスを合わせると街全体の得点の変化がわかります。クリックで配置。タッチ操作ではタップで下見して、同じマスをもう一度タップすると配置できます。</p>
    <p>山には置けません。川には道路だけ置けます。建物を重ねると、元の建物は手札に戻ります。撤去や入れ替えでつながりが変わると、街の得点も変わります。</p>
    <h3>道路と地下鉄</h3>
    <p>斜めを含む周囲8マスと、隣の道路を1マス挟んだ先がつながります。この範囲に駅があれば、範囲外の駅の周囲と、そこから道路を1マス挟んだ先にも届きます。同じ建物は1回だけ数えます。</p>
    <p>配置に関わる建物のうち、隣の建物は黄色い枠、離れた建物は紫の点線で示します。</p>
    <h3>得点の内訳</h3>
    <p>建物ごとに基本点と加点を合計し、倍率を掛けます。「隣の」は道路や地下鉄を使わず、周囲8マスだけを数えます。</p>
    <dl>${buildings
      .map((type) => {
        const rule = activeRules[type];
        return `<dt>${labels[type]} ${rule.base}点</dt><dd>${formula(rule)}</dd>`;
      })
      .join("")}</dl>
    <h3>キーボード</h3>
    <p>1〜7 で建物、0 で撤去を選択。マップにフォーカスして矢印キーで移動、Enter またはスペースで配置します。Ctrl / ⌘ + Z で取り消し、Shift を加えてやり直し。R でマップ設定を開きます。</p>
    <p>作業中の街とアルバムはこのブラウザ内に保存されます。取り消し履歴はページを閉じるまで有効です。</p>
    <h3>Simpludify での実装</h3>
    <p><a href="https://github.com/oz-coden/Metructure" target="_blank" rel="noopener noreferrer">ソースコード</a>から、盤面の描画や<a href="https://github.com/oz-coden/Metructure/blob/main/src/game/balance.ts" target="_blank" rel="noopener noreferrer">得点の計算ルール</a>を確認できます。</p>`,
  );
}

function mapSettings(seed: number, replace: (city: City) => void) {
  open(
    "新しいマップ",
    `
    <p>同じマップ番号なら、地形も手札も同じです。切り替えた後も「戻す」で元の街に戻れます。</p>
    <form>
      <label for="map-id">マップ番号</label>
      <input id="map-id" type="number" min="0" max="4294967295" step="1" required value="${seed}" inputmode="numeric">
      <button type="submit">この番号で最初から</button>
      <button id="different" class="primary" type="button">ランダムに作り直す</button>
    </form>`,
  );
  get("form").onsubmit = (event) => {
    event.preventDefault();
    const number = get<HTMLInputElement>("#map-id").valueAsNumber;
    modal.close();
    replace(createCity(number));
  };
  get("#different").onclick = () => {
    modal.close();
    replace(randomMap());
  };
}

function complete(city: City) {
  const used = counts(city.cells);
  const score = evaluate(city.cells);
  const name = "街 #" + city.seed;
  open(
    "街を完成させる",
    `
    <p>今の街をアルバムに残します。記録した後も、そのまま街づくりを続けられます。</p>
    <div class="summary"><strong>${format(score.total)} pt</strong>
      <span>配置 ${HAND_SIZE - remaining(city)} 枚</span></div>
    <div class="breakdown">${buildings
      .filter((t) => used[t])
      .map((t) => `<div><img src="${icons[t]}" alt="">${labels[t]}<b>${used[t]}</b></div>`)
      .join("")}</div>
    <form>
      <label for="city-name">街の名前</label>
      <input id="city-name" maxlength="32" placeholder="${name}" autocomplete="off">
      <button class="primary">アルバムに記録</button>
      <p class="error" role="alert"></p>
    </form>`,
  );
  get("form").onsubmit = (event) => {
    event.preventDefault();
    try {
      record(city, get<HTMLInputElement>("#city-name").value.trim() || name, score.total);
      modal.close();
      notify("街をアルバムに記録しました");
    } catch {
      get(".error").textContent =
        "記録できませんでした。ブラウザの保存設定と空き容量を確認してください。";
    }
  };
}

function album(replace: (city: City) => void) {
  open(
    "街のアルバム",
    "<p>記録を開くと、続きを編集できます。表示は記録時の得点です。開いた街は現在のルールで採点されます。</p>",
  );
  try {
    const entries = readAlbum();
    if (!entries.length) {
      body.textContent = "「街を完成させる」で記録した街がここに並びます。";
    }
    for (const entry of entries) {
      const button = document.createElement("button");
      button.className = "entry";
      const title = document.createElement("strong");
      title.textContent = entry.name;
      const date = new Date(entry.time).toLocaleDateString("ja-JP");
      const summary = document.createElement("span");
      summary.textContent = `${date}　#${entry.seed}　${format(BigInt(entry.points))} pt`;
      button.append(title, summary);
      button.onclick = () => {
        modal.close();
        replace(restore(entry)!);
      };
      body.append(button);
    }
  } catch {
    body.textContent = "アルバムを読み込めませんでした。ブラウザの保存設定を確認してください。";
    return;
  }
  const transfer = document.createElement("details");
  transfer.innerHTML = `
    <summary>旧サイトから街を引き継ぐ</summary>
    <p>以前遊んだブラウザで<a href="https://github.oz-coden.com/metructure-save/" target="_blank" rel="noopener noreferrer">旧サイトの記録を保存</a>し、ここでファイルを選んでください。作業中の街もアルバムに追加します。今の街は変わりません。</p>
    <input type="file" accept=".json,application/json" aria-label="旧サイトの記録を選ぶ">
    <p role="status"></p>`;
  body.append(transfer);
  const file = transfer.querySelector("input")!;
  file.onchange = async () => {
    const selected = file.files?.[0];
    if (!selected) return;
    const status = transfer.querySelector("p[role=status]")!;
    file.disabled = true;
    try {
      if (selected.size > 12 * 1024 * 1024) throw new Error("Backup too large");
      const text = await selected.text();
      if (!modal.open || !transfer.isConnected) return;
      const added = importCities(JSON.parse(text));
      if (added) {
        album(replace);
        get("#body > p").textContent =
          "アルバムに" + added + "件追加しました。街を選ぶと続きを編集できます。";
      } else {
        status.textContent = "新たに追加できる街はありません。";
      }
    } catch {
      status.textContent =
        "読み込めませんでした。記録ファイルと保存先の空き容量を確認してください。";
    } finally {
      file.value = "";
      file.disabled = false;
    }
  };
}

export function dialogs(current: () => City, replace: (city: City) => void) {
  const reset = () => mapSettings(current().seed, replace);
  get("#close").onclick = () => modal.close();
  get("#guide").onclick = guide;
  get("#album").onclick = () => album(replace);
  get("#finish").onclick = () => complete(current());
  get("#seed").onclick = get("#reset").onclick = reset;
  return { reset, isOpen: () => modal.open };
}
