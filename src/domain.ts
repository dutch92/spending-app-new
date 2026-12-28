export const symbols = {
  RUB: "₽",
  USD: "$",
  EUR: "€",
  GBP: "£",
  KZT: "₸",
  BYN: "Br",
  GEL: "₾",
  TRY: "₺",
};
export type Currency = keyof typeof symbols;
export type Category = {
  id: string;
  name: string;
  icon: string;
  colorHex: string;
  archived: boolean;
};
export type Tag = { id: string; name: string };
export type Expense = {
  id: string;
  amountKopecks: number;
  categoryId: string;
  comment: string;
  spentAt: string;
  createdAt: string;
  updatedAt: string;
  tagIds: string[];
};
export const icons = [
  "shopping",
  "heart",
  "grid",
  "restaurant",
  "child",
  "phone",
  "car",
  "gift",
  "home",
  "pets",
  "book",
  "fitness",
  "travel",
  "games",
  "clothes",
  "coffee",
];
export const colors =
  "#4D6C54 #9A5566 #716A61 #9B6A42 #76628D #617A9C #487D79 #9A6D5D #4E728A #A27B3D #758C56 #92677E".split(
    " ",
  );
export const defaults =
  "groceries health other cafe kids subscriptions transport gifts"
    .split(" ")
    .map((id, i) => ({
      id,
      name: "",
      icon: icons[i],
      colorHex: colors[i],
      archived: false,
    }));
export const clean = (s: string) => s.trim().replace(/\s+/gu, " ");
export const normalize = (s: string) => clean(s).toLowerCase();
export function parseMoney(s: string) {
  const m = /^(\d+)(?:[.,](\d{1,2}))?$/.exec(s.replace(/[ \u00a0\u202f]/g, ""));
  if (!m) return null;
  const v = BigInt(m[1] + (m[2] || "").padEnd(2, "0"));
  return v > 0n && v <= 9007199254740991n ? Number(v) : null;
}
export function editMoney(n: number) {
  return (
    String(BigInt(n) / 100n) +
    (n % 100 ? "." + String(n % 100).padStart(2, "0") : "")
  );
}
export function amount(n: number | bigint) {
  const v = BigInt(n);
  return (
    String(v / 100n).replace(/\B(?=(\d{3})+(?!\d))/g, " ") +
    "," +
    String(v % 100n).padStart(2, "0")
  );
}
export const total = (rows: Expense[]) =>
  rows.reduce((s, r) => s + BigInt(r.amountKopecks), 0n);
export const percent = (n: bigint, d: bigint) =>
  d ? (n * 200n + d) / (2n * d) : 0n;
export const pad = (n: number) => String(n).padStart(2, "0");
export const dateKey = (d: Date) =>
  [
    String(d.getFullYear()).padStart(4, "0"),
    pad(d.getMonth() + 1),
    pad(d.getDate()),
  ].join("-");
export const clock = (d: Date) => pad(d.getHours()) + ":" + pad(d.getMinutes());
export const month = (d: Date) => d.getFullYear() * 12 + d.getMonth();
export function start(m: number) {
  const d = new Date(0);
  d.setFullYear(Math.floor(m / 12), m - Math.floor(m / 12) * 12, 1);
  d.setHours(0, 0, 0, 0);
  return d;
}
export const compare = (a: Expense, b: Expense) =>
  a.spentAt === b.spentAt
    ? 0
    : a.spentAt.slice(0, -1) < b.spentAt.slice(0, -1)
      ? -1
      : 1;
export const limit = 67108864;
export const format = "spending-app-expenses";
export type Backup = {
  format: string;
  schemaVersion: number;
  exportedAt?: string;
  currency: Currency;
  categories?: Category[];
  tags?: Tag[];
  expenses: Expense[];
};
function check(ok: unknown): asserts ok {
  if (!ok) throw Error("restoreInvalid");
}
function str(s: string, max: number, empty = false) {
  check(typeof s === "string" && s.length <= max && (empty || s.trim()));
  return s;
}
function stamp(s: string) {
  check(
    typeof s === "string" &&
      /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z$/.test(s),
  );
  check(new Date(s).toISOString().slice(0, 19) === s.slice(0, 19));
  return s;
}
function unique<T extends Tag | Category | Expense>(rows: T[]) {
  check(Array.isArray(rows));
  const ids = new Set<string>();
  for (const row of rows) {
    const id = str(row.id, 256);
    check(!ids.has(id));
    ids.add(id);
  }
  return ids;
}
export function decode(data: ArrayBuffer): Backup {
  check(data.byteLength <= limit);
  const raw = new TextDecoder("utf-8", { fatal: true }).decode(data);
  // Skip quoted strings, including escaped quotes. All numeric fields are unsigned integers.
  for (const token of raw.matchAll(
    /"(?:[^"\\]|\\.)*"|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g,
  )) {
    if (token[0][0] !== '"')
      check(/^\d+$/.test(token[0]) && Number.isSafeInteger(Number(token[0])));
  }
  const b: Backup = JSON.parse(raw);
  check(
    b.format === format &&
      [1, 2].includes(b.schemaVersion) &&
      typeof b.currency === "string" &&
      Object.hasOwn(symbols, b.currency),
  );
  if (b.exportedAt !== undefined) stamp(b.exportedAt);
  if (b.categories !== undefined) unique(b.categories);
  const categories = b.categories?.map(
    ({ id, name, icon, colorHex, archived }) => {
      str(name, 40, true);
      str(icon, 60);
      check(
        typeof colorHex === "string" &&
          /^#[a-fA-F0-9]{6}$/.test(colorHex) &&
          typeof archived === "boolean",
      );
      return { id, name, icon, colorHex, archived };
    },
  );
  const ids = unique(b.tags === undefined ? [] : b.tags);
  const tags = b.tags?.map(({ id, name }) => ({ id, name: str(name, 30) }));
  unique(b.expenses);
  const expenses = b.expenses.map(
    ({
      id,
      amountKopecks,
      categoryId,
      comment,
      spentAt,
      createdAt,
      updatedAt,
      tagIds = [],
    }) => {
      check(
        Number.isSafeInteger(amountKopecks) &&
          amountKopecks > 0 &&
          typeof comment === "string" &&
          Array.isArray(tagIds) &&
          tagIds.every((t) => ids.has(t)),
      );
      return {
        id,
        amountKopecks,
        categoryId: str(categoryId, 128),
        comment,
        spentAt: stamp(spentAt),
        createdAt: stamp(createdAt),
        updatedAt: stamp(updatedAt),
        tagIds: [...new Set(tagIds)],
      };
    },
  );
  return {
    format,
    schemaVersion: b.schemaVersion,
    exportedAt: b.exportedAt,
    currency: b.currency,
    categories,
    tags,
    expenses,
  };
}
export function encode(b: Backup, csv = false) {
  const fields = [
    "id",
    "amountKopecks",
    "categoryId",
    "comment",
    "spentAt",
    "createdAt",
    "updatedAt",
  ] as const;
  const quote = (s: string) =>
    /[",\r\n]/.test(s) ? '"' + s.replaceAll('"', '""') + '"' : s;
  const blob = new Blob(
    [
      csv
        ? [
            fields.join(","),
            ...b.expenses.map((e) =>
              fields.map((k) => quote(String(e[k]))).join(","),
            ),
          ].join("\r\n")
        : JSON.stringify(b),
    ],
    { type: csv ? "text/csv" : "application/json" },
  );
  check(blob.size <= limit);
  return blob;
}
