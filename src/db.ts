import Dexie, { type Table } from "dexie";
import {
  type Expense,
  type Category,
  type Tag,
  type Backup,
  type Currency,
  defaults,
  compare,
  start,
  normalize,
  format,
} from "./domain";
export type Meta = {
  key: string;
  revision: number;
  currency: Currency;
  language: string;
  file?: number;
  drive?: number;
  backed?: number;
};
type Stored = Expense & { time: number };
type Label = Tag & { norm: string; order: number };
export const db = new Dexie("spending", {
  chromeTransactionDurability: "strict",
}) as Dexie & {
  expenses: Table<Stored, string>;
  categories: Table<Category, string>;
  tags: Table<Label, string>;
  settings: Table<Meta, string>;
};
db.version(1).stores({
  expenses: "id,time,[categoryId+time],categoryId,*tagIds",
  categories: "id",
  tags: "id,norm,order",
  settings: "key",
});
db.on("populate", async (tx) => {
  await tx.table("categories").bulkAdd(defaults);
  await tx
    .table("settings")
    .add({ key: "app", revision: 0, currency: "RUB", language: "" });
});
export async function meta() {
  const value = await db.settings.get("app");
  if (!value) throw Error("historyError");
  return value;
}
export async function probe() {
  await db.transaction("rw", db.settings, async () => {
    const m = await meta();
    await db.settings.put({ ...m, key: "probe" });
    if (!(await db.settings.get("probe"))) throw Error();
    await db.settings.delete("probe");
  });
}
export function write<T>(action: (m: Meta) => Promise<T>, dirty = true) {
  return db.transaction("rw", db.tables, async () => {
    const m = await meta();
    const result = await action(m);
    if (dirty) m.revision++;
    await db.settings.put(m);
    return result;
  });
}
const stored = (e: Expense) => ({ ...e, time: Date.parse(e.spentAt) });
export async function range(m: number, count = 1) {
  return (
    await db.expenses
      .where("time")
      .between(+start(m - count + 1), +start(m + 1))
      .reverse()
      .toArray()
  ).sort((a, b) => compare(b, a));
}
export async function catalog() {
  return db.transaction("r", db.tables, async () => {
    const [settings, categories, tags, count] = await Promise.all([
      meta(),
      db.categories.toArray(),
      db.tags.orderBy("order").reverse().toArray(),
      db.expenses.count(),
    ]);
    const usage = new Map(
      await Promise.all(
        categories.map(
          async (c) =>
            [
              c.id,
              await db.expenses.where("categoryId").equals(c.id).count(),
            ] as const,
        ),
      ),
    );
    return { settings, categories, tags, count, usage };
  });
}
export function save(
  e: Expense,
  names: string[],
  original: Expense | undefined,
  currency: Currency,
) {
  return write(async (m) => {
    if (currency !== m.currency) throw Error("baseCurrency");
    const old = await db.expenses.get(e.id);
    if (original && (!old || old.updatedAt !== original.updatedAt))
      throw Error("recordMissing");
    const cat = await db.categories.get(e.categoryId);
    if ((!cat || cat.archived) && original?.categoryId !== e.categoryId)
      throw Error("chooseCategory");
    const tagIds: string[] = [];
    let order = (await db.tags.orderBy("order").last())?.order ?? 0;
    for (const name of names) {
      const norm = normalize(name);
      const matched = await db.tags.where("norm").equals(norm).toArray();
      let tag = matched.find((t) => old?.tagIds.includes(t.id)) || matched[0];
      if (!tag) {
        tag = { name, norm, id: crypto.randomUUID(), order: ++order };
        await db.tags.add(tag);
      }
      if (!tagIds.includes(tag.id)) tagIds.push(tag.id);
    }
    const value = stored({ ...e, tagIds });
    if (original) await db.expenses.put(value);
    else await db.expenses.add(value);
  });
}
export function remove(e: Expense) {
  return write(async (m) => {
    const old = await db.expenses.get(e.id);
    if (!old || old.updatedAt !== e.updatedAt) throw Error("recordMissing");
    await db.expenses.delete(e.id);
    const currency = m.currency;
    return () =>
      write(async (current) => {
        if (
          currency !== current.currency ||
          (await db.tags.bulkGet(old.tagIds)).includes(undefined)
        )
          throw Error("saveError");
        await db.expenses.add(old);
      });
  });
}
export function snapshot() {
  return db.transaction("r", db.tables, async () => {
    const { currency, revision } = await meta();
    const backup: Backup = {
      format,
      schemaVersion: 2,
      exportedAt: new Date().toISOString(),
      currency,
      categories: await db.categories.toArray(),
      tags: (await db.tags.orderBy("order").toArray()).map(({ id, name }) => ({
        id,
        name,
      })),
      expenses: (await db.expenses.toArray())
        .sort(compare)
        .map(({ time, ...e }) => e),
    };
    return { backup, revision };
  });
}
export function restore(b: Backup, replace: boolean, expected: Meta) {
  return write(async (m) => {
    if (m.revision !== expected.revision || m.currency !== expected.currency)
      throw Error("stale");
    const count = await db.expenses.count();
    if (!replace && count && m.currency !== b.currency)
      throw Error("restoreCurrencyConflict");
    if (replace) {
      await db.expenses.clear();
      if (b.categories) await db.categories.clear();
      if (b.tags) await db.tags.clear();
    }
    async function insert<T extends { id: string }>(
      table: Table<T, string>,
      rows: T[],
    ) {
      let added = 0;
      for (let i = 0; i < rows.length; i += 1000) {
        const batch = rows.slice(i, i + 1000);
        const existing = await table.bulkGet(batch.map((r) => r.id));
        const fresh = batch.filter((_, index) => !existing[index]);
        await table.bulkAdd(fresh);
        added += fresh.length;
      }
      return added;
    }
    await insert(db.categories, b.categories || []);
    if (replace) await insert(db.categories, defaults);
    let order = (await db.tags.orderBy("order").last())?.order ?? 0;
    await insert(
      db.tags,
      (b.tags || []).map((t) => ({
        ...t,
        norm: normalize(t.name),
        order: ++order,
      })),
    );
    const added = await insert(db.expenses, b.expenses.map(stored));
    m.currency = b.currency;
    return {
      added,
      skipped: b.expenses.length - added,
      count: replace ? count : 0,
    };
  });
}
