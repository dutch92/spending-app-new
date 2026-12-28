import "fake-indexeddb/auto";
import { expect, test } from "vitest";
import {
  parseMoney,
  amount,
  editMoney,
  percent,
  format,
  decode,
  encode,
  start,
  month,
  limit,
  total,
} from "./domain";
import { db, meta, restore, snapshot, remove, write, save, range } from "./db";
const stamp = "2024-02-29T23:15:00.123456Z";
const e = {
  id: "__proto__",
  amountKopecks: 123456,
  categoryId: "missing",
  comment: 'a,"b"\nc',
  spentAt: stamp,
  createdAt: stamp,
  updatedAt: stamp,
  tagIds: ["t", "t"],
};
const data = {
  format,
  schemaVersion: 2,
  currency: "EUR",
  expenses: [e],
  tags: [{ id: "t", name: "Lunch" }],
};
const parse = (input: unknown) =>
  decode(
    new TextEncoder().encode(
      typeof input === "string" ? input : JSON.stringify(input),
    ).buffer,
  );
test("integer money", () => {
  expect(
    ["0.01", "12,5", "1 234,56", "1\xa0234.56", "90071992547409.91"].map(
      parseMoney,
    ),
  ).toEqual([1, 1250, 123456, 123456, Number.MAX_SAFE_INTEGER]);
  for (const v of ["+12", "0", "-1", "1.", "4.000", "9e2", "90071992547409.92"])
    expect(parseMoney(v)).toBeNull();
  expect(editMoney(123456)).toBe("1234.56");
  expect(amount(123456)).toBe("1 234,56");
  expect(
    total(
      [e, e].map((r) => ({ ...r, amountKopecks: Number.MAX_SAFE_INTEGER })),
    ),
  ).toBe(18014398509481982n);
  expect(percent(47150n, 619000n)).toBe(8n);
  expect(percent(1n, 201n)).toBe(0n);
});
test("calendar boundary and DST", () => {
  const jan = month(new Date(2027, 0, 20));
  expect(start(jan - 1).getMonth()).toBe(11);
  const march = month(new Date(2026, 2, 12));
  if (Intl.DateTimeFormat().resolvedOptions().timeZone === "Europe/Berlin")
    expect(+start(march + 1) - +start(march)).toBe(743 * 3600000);
});
test("validate before coercion", () => {
  for (const bad of [
    "1.000000000000000001",
    "1e2",
    "1.5",
    "9007199254740992",
    "null",
    '"1"',
  ])
    expect(() =>
      parse(JSON.stringify(data).replace("123456,", bad + ",")),
    ).toThrow();
  for (const bad of [
    "2025-02-29T00:00:00Z",
    "2024-02-29T24:00:00Z",
    "2026-01-01T10:00:00",
  ])
    expect(() =>
      parse({ ...data, expenses: [{ ...e, spentAt: bad }] }),
    ).toThrow();
  for (const patch of [
    { tags: [] },
    { expenses: [e, e] },
    { currency: "JPY" },
    { categories: null },
    { schemaVersion: 3 },
  ])
    expect(() => parse({ ...data, ...patch })).toThrow();
  expect(() => decode(new Uint8Array([0xff]).buffer)).toThrow();
  expect(() => decode(new ArrayBuffer(limit + 1))).toThrow();
  expect(
    parse({
      format,
      currency: "RUB",
      schemaVersion: 1,
      expenses: [{ ...e, tagIds: undefined }],
    }).expenses[0].tagIds,
  ).toEqual([]);
});
test("transactional merge, rollback, undo, move, replace and round trip", async () => {
  const b = parse(data);
  const before = await meta();
  expect((await restore(b, false, before)).added).toBe(1);
  await expect(restore(b, true, before)).rejects.toThrow("stale");
  expect((await restore(b, false, await meta())).added).toBe(0);
  await expect(
    restore({ ...b, currency: "USD" }, false, await meta()),
  ).rejects.toThrow("restoreCurrencyConflict");
  await expect(
    write(async () => {
      await db.expenses.clear();
      throw Error("quota");
    }),
  ).rejects.toThrow();
  const undo = await remove(e);
  expect(await db.expenses.count()).toBe(0);
  await undo();
  const { backup } = await snapshot();
  expect(backup.expenses).toEqual([{ ...e, tagIds: ["t"] }]);
  expect(decode(await encode(backup).arrayBuffer())).toEqual(backup);
  expect(await encode(backup, true).text()).toContain('"a,""b""\nc"');
  await save(
    { ...e, spentAt: "2026-01-01T12:00:00Z" },
    ["lunch", "Lunch"],
    e,
    "EUR",
  );
  expect(await range(month(new Date(stamp)))).toHaveLength(0);
  expect((await range(2026 * 12))[0].tagIds).toEqual(["t"]);
  expect(
    (await restore({ ...b, currency: "USD" }, true, await meta())).count,
  ).toBe(1);
  expect((await meta()).currency).toBe("USD");
});
test("100k under limit", () => {
  const input = JSON.stringify({
    ...data,
    expenses: Array.from({ length: 100000 }, (_, i) => ({
      ...e,
      id: String(i),
    })),
  });
  expect(parse(input).expenses.length).toBe(100000);
}, 20000);
