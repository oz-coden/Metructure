import { SpriteSheet } from "@simpludify/web";
import { indexAt, SIDE, type City } from "../game/board.ts";

// Every sprite uses the same 100-unit footprint, in the palette and in the world.
const art = new Map<string, string>();
function sprite(body: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 100 100"
    stroke-linejoin="round" stroke-linecap="round">${body}</svg>`;
  const url = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  art.set(url, body);
  return url;
}

const shadow = '<ellipse cx="51" cy="82" rx="43" ry="9" fill="#397765" opacity=".23"/>';

function pine(x: number, y: number, size: number) {
  return `<g transform="translate(${x} ${y}) scale(${size})">
    <path d="M-2 -8h4V1h-4z" fill="#886740"/>
    <path d="M0 -41L-10 -22H-6L-14 -6Q0 -2 14 -6L6 -22H10Z" fill="#277561"/>
    <path d="M0 -41L-10 -22H-6L-14 -6L0 -10Z" fill="#4ca56c"/>
    <path d="M-10 -22L0 -41V-25Z" fill="#91c960"/></g>`;
}

function tree(x: number, y: number, size: number, lime = false) {
  return `<g transform="translate(${x} ${y}) scale(${size})">
    <path d="M0 -3V-20" stroke="#84633b" stroke-width="5"/>
    <ellipse cy="-28" rx="16" ry="20" fill="${lime ? "#69a642" : "#2e8c56"}"/>
    <ellipse cx="-3" cy="-31" rx="13" ry="16" fill="${lime ? "#a0cf46" : "#59b954"}"/>
    <path d="M-10 -33Q-9 -40 -4 -40" stroke="${lime ? "#def07e" : "#9bdf64"}" stroke-width="5" fill="none"/>
    </g>`;
}

function windows(x: number, y: number, columns: number, rows: number, color = "#e1f6ef") {
  return Array.from(
    { length: rows * columns },
    (_, i) =>
      `<rect x="${x + (i % columns) * 12}" y="${y + Math.floor(i / columns) * 13}" width="7" height="8" rx="1" fill="${color}"/>`,
  ).join("");
}

const home = `${shadow}
  ${tree(81, 77, 0.97)}
  <path fill="#bc814c" d="M15 82V48L39 24H70L79 51V80L54 87Z"/>
  <path fill="#ffdca0" d="M51 54L79 49V78L51 84Z"/>
  <path fill="#fff2ca" d="M16 80V48L36 24L56 50V85Z"/>
  <path fill="#953f36" d="M56 52L84 48V54L56 60L36 34L10 54V47L36 20Z"/>
  <path fill="#db593b" d="M35 20L65 17L85 48L56 53Z"/>
  <path fill="#fb7a48" d="M10 47L35 16L66 14L85 46L57 50L35 27L10 54Z"/>
  <path fill="#db5c39" d="M35 16L65 14L85 46L57 50Z"/>
  <path fill="#b34431" d="M57 20V8H68V33Z"/><path fill="#ffe9bb" d="M55 8H69V13H55Z"/>
  <path fill="#5b8987" d="M30 82V62Q36 55 42 62V84Z"/>
  <circle cx="36" cy="45" r="5" fill="#69a9b3" stroke="#d99058" stroke-width="2"/>
  <path fill="#65a7aa" d="M61 59L73 57V69L61 71Z"/>
  <path stroke="#fff4d3" stroke-width="2" d="M67 57V70M61 65L72 63"/>
  ${tree(16, 88, 0.65, true)}`;

const shop = `${shadow}
  <path fill="#cc9764" d="M12 49H87V78L75 85H12Z"/>
  <path fill="#fff1c4" d="M13 43H74V82H13Z"/>
  <path fill="#34777a" d="M19 52H46V72H19ZM52 52H68V82H52Z"/>
  <path fill="#9ddadd" d="M22 55H44V69H22ZM55 55H65V71H55Z"/>
  <path stroke="#fff" opacity=".8" stroke-width="2" d="M25 66L34 57M34 67L41 60"/>
  <path fill="#23645d" d="M15 25L26 18H84V41H15Z"/>
  <path fill="#339a88" d="M14 25H75V38H14Z"/>
  <path fill="#ffbb52" d="M28 28H59V33H28Z"/>
  <path fill="#317d70" d="M74 38L84 30L94 46L83 51Z"/>
  ${Array.from({ length: 7 }, (_, i) => `<path d="M${14 + i * 8.8} 37h9L${17 + i * 11} 51v3q-5.5 8 -11 0v-3Z" fill="${i % 2 ? "#fff6d7" : "#f06b4b"}"/>`).join("")}
  <path fill="#d27739" d="M7 77H21L19 86H10Z"/><circle cx="14" cy="74" r="7" fill="#75b74e"/>`;

const factory = `${shadow}
  <path d="M63 55L65 11H76L80 55ZM42 54L44 22H54L57 54Z" fill="#c26344"/>
  <path d="M65 20H76M44 31H54" stroke="#ffebb5" stroke-width="6" stroke-linecap="butt"/>
  <path d="M62 11H78M42 22H55" stroke="#7d6653" stroke-width="5"/>
  <path d="M10 83V49L32 35V49L54 35V49L76 35L91 44V77L77 84Z" fill="#c77943"/>
  <path d="M10 81V49L32 35V49L54 35V49L76 35V81Z" fill="#ffb347"/>
  <path d="M8 50L32 34M31 50L54 34M53 50L76 34L90 42" fill="none" stroke="#905942" stroke-width="5"/>
  <path fill="#506770" d="M17 56H68V67H17ZM45 71H68V82H45Z"/>
  <path d="M28 55V68M42 55V68M56 55V68" stroke="#ffd278" stroke-width="3"/>
  <path d="M49 75H64M49 79H64" stroke="#97a29c" stroke-width="2"/>`;

const office = `${shadow}
  <path fill="#3c618f" d="M23 18L39 9H71V76L61 81H23Z"/>
  <path fill="#a7d9f0" d="M23 18L39 9H71L58 18Z"/>
  <path fill="#588bc1" d="M23 18H58V81H23Z"/>
  ${windows(31, 26, 2, 4)}
  <path fill="#387e93" d="M49 46L60 39H88V80L77 86H49Z"/>
  <path fill="#b6ebec" d="M49 46L60 39H88L77 46Z"/>
  <path fill="#66b5cb" d="M49 46H77V86H49Z"/>
  <path d="M54 54H72M54 63H72M54 72H72" stroke="#effaf5" stroke-width="4"/>
  <path fill="#335e77" d="M58 86V78H69V86Z"/>${tree(20, 88, 0.8)}`;

const park = `${shadow}
  <ellipse cx="50" cy="73" rx="44" ry="15" fill="#73b84a"/>
  <ellipse cx="50" cy="69" rx="44" ry="15" fill="#add85a"/>
  <path d="M48 85Q30 74 62 64" fill="none" stroke="#fff0a5" stroke-width="9"/>
  ${pine(72, 67, 1.32)}${tree(35, 71, 1.25)}${tree(18, 77, 0.65, true)}
  <path d="M60 77V69M81 77V69" stroke="#88552d" stroke-width="4"/>
  <path d="M56 68H84M56 61H84" stroke="#cd8142" stroke-width="6"/>
  <circle cx="25" cy="77" r="3" fill="#fff"/><circle cx="80" cy="82" r="3" fill="#fff26b"/>`;

const metro = `${shadow}
  <path fill="#41506b" d="M9 76L26 58H78L91 78L74 87H9Z"/>
  <path fill="#889cb2" d="M9 76L26 58H77L62 76Z"/>
  <path d="M25 75L36 63H63L52 75Z" fill="#283749"/>
  <path d="M22 74V50L34 38M68 75V52L82 41V64" stroke="#ffc454" stroke-width="5" fill="none"/>
  <path d="M48 58V42" stroke="#575775" stroke-width="6"/>
  <rect x="26" y="8" width="43" height="40" rx="10" fill="#68429a"/>
  <rect x="26" y="6" width="41" height="37" rx="9" fill="#8e68c9"/>
  <path d="M36 34V16L46 28L57 16V34" fill="none" stroke="#fff" stroke-width="5"/>`;

const remove = `${shadow}
  <g transform="rotate(38 50 50)"><rect x="45" y="25" width="10" height="43" rx="4" fill="#bd8146"/>
  <path d="M37 10H63Q63 29 50 29T37 10Z" fill="none" stroke="#a7643b" stroke-width="8"/>
  <path d="M30 54H70Q73 85 50 93Q27 85 30 54Z" fill="#67858a"/>
  <path d="M30 54H50V89Q29 80 30 54Z" fill="#abc2c1"/></g>`;

const mountain = `${shadow}
  <path d="M3 76L32 22L59 77Z" fill="#92afa2"/><path d="M32 22L59 77H31Z" fill="#61887c"/>
  <path d="M21 43L32 22L43 44L33 39L28 45Z" fill="#fffae8"/>
  <path d="M21 79L56 11Q58 7 60 11L93 79Z" fill="#8aa599"/>
  <path d="M57 10L93 79H69L53 60L59 50L53 39Z" fill="#5b8077"/>
  <path d="M43 36L56 11Q58 7 60 11L74 40L62 35L57 44L50 33Z" fill="#fffdf1"/>
  <path d="M58 10L74 40L62 35L57 44L60 30Z" fill="#d7ecdf"/>
  <path d="M16 79Q50 67 84 80Q73 88 23 86Z" fill="#6baa63"/>
  ${pine(17, 83, 0.75)}${pine(33, 87, 1.1)}${pine(81, 85, 0.9)}
  <ellipse cx="58" cy="82" rx="7" ry="4" fill="#bbc9ae"/>`;

const dirs = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
] as const;
function mask(i: number, is: (n: number) => boolean) {
  let result = 0;
  dirs.forEach(([dx, dy], k) => {
    const n = indexAt((i % SIDE) + dx, Math.floor(i / SIDE) + dy);
    if (n >= 0 && is(n)) result |= 1 << k;
  });
  return result;
}

function road(bits: number, bridge: boolean) {
  const lanes = bits === 0 ? 5 : bits;
  const arms = (thickness: number, color: string) =>
    dirs
      .map((_, k) =>
        lanes & (1 << k)
          ? `<path transform="rotate(${k * 90} 50 50)" d="M50 -1V51" stroke="${color}" stroke-width="${thickness}" stroke-linecap="butt"/>`
          : "",
      )
      .join("");
  const border = bridge ? "#b47749" : "#c9cbb0";
  return sprite(`<circle cx="50" cy="50" r="32" fill="${border}"/>${arms(64, border)}
    ${arms(53, bridge ? "#ffdb93" : "#e6e1c6")}<circle cx="50" cy="50" r="26" fill="#6e8182"/>
    ${arms(44, "#6e8182")}
    ${dirs
      .map((_, k) =>
        lanes & (1 << k)
          ? `<g transform="rotate(${k * 90} 50 50)">
      <path d="M50 6V19M50 31V40" stroke="#ffecac" stroke-width="4"/>
      ${bridge ? '<path d="M21 8H24M76 8H79M21 24H24M76 24H79" stroke="#ffd384" stroke-width="6"/>' : ""}
    </g>`
          : "",
      )
      .join("")}`);
}

export const icons = {
  home: sprite(home),
  shop: sprite(shop),
  factory: sprite(factory),
  office: sprite(office),
  park: sprite(park),
  metro: sprite(metro),
  road: road(5, false),
  remove: sprite(remove),
};
// Windows are drawn on the buildings so terrain can darken without dimming the lights.
const nightIcons = {
  ...icons,
  home: sprite(
    home +
      `<circle cx="36" cy="45" r="4.5" fill="#ffdc72"/><path d="M61 59L73 57V69L61 71Z" fill="#ffcc5f"/>
  <path d="M67 57V70M61 65L72 63" stroke="#fffbd4" stroke-width="2"/>`,
  ),
  office: sprite(
    office +
      windows(31, 26, 2, 4, "#ffdb72") +
      '<path d="M54 54H72M54 72H72" stroke="#ffdc80" stroke-width="4"/>',
  ),
  shop: sprite(shop + '<path fill="#ffda7e" d="M22 55H44V69H22ZM55 55H65V71H55Z"/>'),
  factory: sprite(
    factory + '<path fill="#ffdb79" d="M18 57H27V66H18ZM43 57H54V66H43ZM56 57H67V66H56Z"/>',
  ),
};
const peaks = sprite(mountain);
const roads = Array.from({ length: 32 }, (_, i) => road(i & 15, i >= 16));

export function feature(city: City, i: number, dark: boolean): string | undefined {
  if (city.land[i] === "mountain") return peaks;
  const type = city.cells[i];
  if (type === "road") {
    return roads[mask(i, (n) => city.cells[n] === "road") + (city.land[i] === "river" ? 16 : 0)];
  }
  return type ? (dark ? nightIcons : icons)[type] : undefined;
}

function grass(variant: number, dark: boolean) {
  const color = dark
    ? ["#295650", "#305d55", "#2e5b52", "#345f55", "#2d5955"][variant % 5]
    : ["#bada8d", "#bfdf94", "#b9dd91", "#c3e397", "#bfe196"][variant % 5];
  const tuft =
    '<path d="M-6 -3L-2 2M1 1L3 -6M5 2L8 -1" stroke="#79b561" stroke-width="3" opacity=".56"/>';
  const flowers =
    '<circle r="4.5" fill="#fffbea"/><circle r="2.1" fill="#ffbb4c"/><circle cx="8" cy="8" r="3" fill="#fff4ae"/>';
  return sprite(`<rect width="100" height="100" fill="${color}"/>
    <path d="M1 1H99M1 1V99" stroke="${dark ? "#568776" : "#e3f5b7"}" stroke-width="2" opacity=".7"/>
    <path d="M1 99H99V1" fill="none" stroke="${dark ? "#153e42" : "#7bb66c"}" stroke-width="2" opacity=".58"/>
    <g transform="translate(${14 + ((variant * 31) % 71)} ${17 + ((variant * 17) % 64)})">${variant % 7 === 1 ? flowers : tuft}</g>
    <g transform="translate(${17 + ((variant * 11) % 60)} ${80 - ((variant * 9) % 37)}) scale(.64)">${variant % 3 ? "" : tuft}</g>
    <path d="M${14 + ((variant * 27) % 65)} ${60 + ((variant * 43) % 31)}h4m7 -5h2" stroke="${dark ? "#79a598" : "#f6ffce"}" opacity=".65" stroke-width="3"/>`);
}

function river(bits: number, dark: boolean) {
  const bank = dirs
    .map((_, k) =>
      bits & (1 << k)
        ? ""
        : `<g transform="rotate(${k * 90} 50 50)">
      <path d="M0 0H100V8Q76 16 51 11T0 9Z" fill="${dark ? "#194867" : "#499eb8"}"/>
      <path d="M0 0H100V6Q76 12 51 8T0 6Z" fill="${dark ? "#749d9c" : "#f7df9c"}"/>
      <path d="M0 0H100V2Q76 7 51 4T0 2Z" fill="${dark ? "#367063" : "#83ba63"}"/>
     </g>`,
    )
    .join("");
  return sprite(`<rect width="100" height="100" fill="${dark ? "#24628b" : "#63c7df"}"/>
    <path d="M0 53Q24 44 51 53T100 53V100H0Z" fill="${dark ? "#21517b" : "#52b8d5"}" opacity=".48"/>
    ${bank}<path d="M16 37q6 3 12 0t12 0m16 26q6 3 12 0t12 0M42 77h7M63 27h4" fill="none" stroke="${dark ? "#79bcdc" : "#ccf7f4"}" stroke-width="3.5"/>
    <rect x="1" y="1" width="98" height="98" stroke="#2c929d" opacity=".26" stroke-width="2" fill="none"/>`);
}

function landscape(dark: boolean) {
  return {
    lawns: Array.from({ length: 19 }, (_, i) => grass(i, dark)),
    water: Array.from({ length: 16 }, (_, i) => river(i, dark)),
  };
}
const day = landscape(false);
const night = landscape(true);
export function ground(city: City, i: number, dark: boolean) {
  const { lawns, water } = dark ? night : day;
  return city.land[i] === "river"
    ? water[mask(i, (n) => city.land[n] === "river")]!
    : lawns[(city.seed + i * 31 + i * i * 7) % lawns.length]!;
}

function border(color: string, opacity: number, dashed = false) {
  return sprite(
    `<rect x="4" y="4" width="92" height="92" rx="11" fill="${color}" fill-opacity="${opacity}" stroke="${color}" stroke-width="6" ${dashed ? 'stroke-dasharray="14 11"' : ""}/>`,
  );
}

export const markers = {
  hover: border("#146449", 0.12),
  blocked: border("#b04c30", 0.18),
  link: border("#fff8be", 0.1),
  remote: border("#8646b5", 0.08, true),
};

export const nightMarkers = {
  ...markers,
  hover: border("#abfbd3", 0.15),
  blocked: border("#ff957c", 0.2),
  remote: border("#d4b8ff", 0.11, true),
};

// Keep the whole board on one texture. All layers start on this sheet, so
// changing a frame at hover time never waits for an image decode.
function makeSheet() {
  const columns = Math.ceil(Math.sqrt(art.size));
  const tiles = [...art.values()].map((body, index) => {
    const x = (index % columns) * 100;
    const y = Math.floor(index / columns) * 100;
    return `<svg x="${x}" y="${y}" width="100" height="100" overflow="hidden">${body}</svg>`;
  });
  const cell = 160;
  const pixels = columns * cell;
  const sheetSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${pixels}" height="${pixels}"
    viewBox="0 0 ${columns * 100} ${columns * 100}" stroke-linejoin="round" stroke-linecap="round">${tiles.join("")}</svg>`;
  const url = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(sheetSvg);
  // DOM icons and Tilemap cells refer to the same artwork by its URL.
  const names = Object.fromEntries([...art.keys()].map((key, i) => [key, i]));
  return SpriteSheet.grid(url, { frameWidth: cell, frameHeight: cell, names });
}
export const sheet = makeSheet();
