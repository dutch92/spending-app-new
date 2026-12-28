import { useEffect, useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import {
  MdAdd,
  MdClose,
  MdCheck,
  MdKeyboardArrowDown,
  MdKeyboardArrowUp,
  MdOutlineCalendarToday,
  MdOutlineEditNote,
  MdOutlineDelete,
} from "react-icons/md";
import {
  type Expense,
  clean,
  normalize,
  dateKey,
  clock,
  parseMoney,
  editMoney,
} from "./domain";
import { save, remove, db } from "./db";
import { Confirm, Icon, Title, useApp } from "./ui";
export function Form({
  row,
  close,
  onDirty,
}: {
  row?: Expense;
  close?: () => void;
  onDirty?: (dirty: boolean) => void;
}) {
  const {
    t,
    now,
    categories,
    category,
    usage,
    name,
    tags,
    symbol,
    settings,
    fmt,
    notice,
  } = useApp();
  const [value, setValue] = useState(row ? editMoney(row.amountKopecks) : ""),
    [cat, setCat] = useState(row?.categoryId || ""),
    [expanded, expand] = useState(false);
  const [selected, select] = useState<string[]>(
    () =>
      row?.tagIds.flatMap(
        (id) => tags.find((tag) => tag.id === id)?.name ?? [],
      ) || [],
  );
  const [tag, setTag] = useState(""),
    [comment, setComment] = useState(row?.comment || ""),
    [date, setDate] = useState(""),
    [time, setTime] = useState("");
  const [confirm, ask] = useState(false),
    [busy, lock] = useState(false),
    [error, fail] = useState("");
  const main = useRef<HTMLElement>(null),
    input = useRef<HTMLInputElement>(null);
  const dirty = !!(
    value ||
    cat ||
    selected.length ||
    tag ||
    comment ||
    date ||
    time ||
    busy
  );
  useEffect(() => onDirty?.(dirty), [dirty, onDirty]);
  const active = categories
    .filter((c) => !c.archived || c.id === row?.categoryId)
    .sort(
      (a, b) =>
        (usage.get(b.id) || 0) - (usage.get(a.id) || 0) ||
        (a.id < b.id ? -1 : 1),
    );
  if (row && !categories.some((c) => c.id === row.categoryId))
    active.push(category(row.categoryId));
  const more = active.length > 8,
    collapsed = more && !expanded;
  const counts = useLiveQuery(async () => {
    const result = new Map<string, number>();
    if (cat)
      await db.expenses
        .where("categoryId")
        .equals(cat)
        .each((e) => {
          for (const id of e.tagIds) result.set(id, (result.get(id) || 0) + 1);
        });
    return result;
  }, [cat]);
  const has = (s: string) =>
    selected.some((v) => normalize(s) === normalize(v));
  const suggestions = tags
    .filter((v) => counts?.has(v.id) && !has(v.name))
    .sort((a, b) => counts!.get(b.id)! - counts!.get(a.id)!)
    .slice(0, 6);
  const combined = () =>
    clean(tag) && !has(tag) ? [...selected, clean(tag)] : selected;
  const base = row ? new Date(row.spentAt) : now;
  const chosenDate = date || dateKey(base),
    chosenTime = time || clock(base);
  async function submit(deleting = false) {
    if (busy) return;
    fail("");
    ask(false);
    const n = parseMoney(value);
    if (!deleting && !n) return fail(t("invalidAmount"));
    if (!deleting && !active.some((c) => c.id === cat))
      return fail(t("chooseCategory"));
    lock(true);
    try {
      if (deleting && row) {
        await remove(row);
        notice(t("expenseDeleted"));
        close?.();
        return;
      }
      const instant = new Date(),
        at = row ? new Date(row.spentAt) : new Date(instant);
      if (date) {
        const [y, m, d] = date.split("-").map(Number);
        at.setFullYear(y, m - 1, d);
      }
      if (time) {
        const [h, m] = time.split(":").map(Number);
        at.setHours(h, m, 0, 0);
      }
      const stamp = instant.toISOString();
      await save(
        {
          id: row?.id || crypto.randomUUID(),
          amountKopecks: n!,
          categoryId: cat,
          comment: comment.trim(),
          createdAt: row?.createdAt || stamp,
          updatedAt: stamp,
          spentAt: row && !date && !time ? row.spentAt : at.toISOString(),
          tagIds: [],
        },
        combined(),
        row,
        settings.currency,
      );
      (document.activeElement as HTMLElement)?.blur();
      setValue("");
      setCat("");
      setTag("");
      select([]);
      setComment("");
      setDate("");
      setTime("");
      expand(false);
      main.current!.scrollTop = 0;
      notice(t(row ? "expenseUpdated" : "expenseSaved"));
      close?.();
    } catch (e) {
      fail(
        t(
          e instanceof Error &&
            ["recordMissing", "chooseCategory", "baseCurrency"].includes(
              e.message,
            )
            ? e.message
            : deleting
              ? "deleteError"
              : "saveError",
        ),
      );
    } finally {
      lock(false);
    }
  }
  return (
    <div className="form" aria-busy={busy}>
      <main ref={main} inert={busy}>
        {!row && <Title>{t("newExpense")}</Title>}
        <label className="amount">
          <small>{t("expenseAmount")}</small>
          <span>
            <input
              aria-label={t("expenseAmount")}
              inputMode="decimal"
              placeholder="0"
              style={{
                width: Math.max(value.length, 1) + 0.1 + "ch",
                fontSize:
                  "max(16px,min(38px," +
                  430 / Math.max(1, value.length) +
                  "vw, " +
                  490 / Math.max(1, value.length) +
                  "px))",
              }}
              value={value}
              onChange={(e) => setValue(e.target.value)}
            />
            {symbol}
          </span>
        </label>
        <div className="caption">
          <small>{t("category")}</small>
          {more && (
            <button aria-expanded={expanded} onClick={() => expand(!expanded)}>
              {expanded
                ? t("showFewerCategories")
                : t("showAllCategoriesCount", { count: active.length })}
              {expanded ? <MdKeyboardArrowUp /> : <MdKeyboardArrowDown />}
            </button>
          )}
        </div>
        <div className={"grid " + (collapsed ? "peek" : "")}>
          {active.slice(0, collapsed ? 8 : undefined).map((c, i) => (
            <button
              key={c.id}
              inert={collapsed && i >= 4}
              aria-hidden={collapsed && i >= 4}
              tabIndex={collapsed && i >= 4 ? -1 : 0}
              aria-pressed={cat === c.id}
              style={{ color: c.colorHex }}
              onClick={() => {
                (document.activeElement as HTMLElement)?.blur();
                setCat(c.id);
                fail("");
              }}
            >
              <Icon id={c.icon} />
              <span>{name(c)}</span>
            </button>
          ))}
        </div>
        <div className="caption">
          <small>{t("tags")}</small>
        </div>
        {(selected.length > 0 || suggestions.length > 0) && (
          <div className="chips">
            {selected.map((s) => (
              <button
                key={s}
                aria-pressed
                onClick={() => select(selected.filter((v) => v !== s))}
              >
                {s}
                <MdClose />
              </button>
            ))}
            {suggestions.map((v) => (
              <button key={v.id} onClick={() => select([...selected, v.name])}>
                {v.name}
              </button>
            ))}
          </div>
        )}
        <form
          className="field"
          onSubmit={(e) => {
            e.preventDefault();
            select(combined());
            setTag("");
            input.current?.focus();
          }}
        >
          <input
            ref={input}
            aria-label={t("addTag")}
            placeholder={t("addTag")}
            value={tag}
            maxLength={30}
            onChange={(e) => setTag(e.target.value)}
          />
          <button aria-label={t("addTag")}>
            <MdAdd />
          </button>
        </form>
        <div className="card details">
          <label>
            <i>
              <MdOutlineEditNote />
            </i>
            <div>
              <small>{t("comment")}</small>
              <input
                placeholder="—"
                value={comment}
                onChange={(e) => setComment(e.target.value)}
              />
            </div>
          </label>
          <div>
            <i>
              <MdOutlineCalendarToday />
            </i>
            <label>
              <small>{t("expenseDate")}</small>
              {fmt(new Date(chosenDate + "T12:00"), {
                weekday: "short",
                month: "short",
                day: "numeric",
              })}
              <input
                aria-label={t("expenseDate")}
                type="date"
                min={
                  dateKey(base) < "1970-01-01" ? dateKey(base) : "1970-01-01"
                }
                max={dateKey(now)}
                value={chosenDate}
                onChange={(e) => {
                  if (e.target.validity.valid) setDate(e.target.value);
                }}
              />
            </label>
            <label>
              <small>{t("expenseTime")}</small>
              {fmt(new Date("2000-01-01T" + chosenTime), {
                hour: "2-digit",
                minute: "2-digit",
              })}
              <input
                aria-label={t("expenseTime")}
                type="time"
                value={chosenTime}
                onChange={(e) => setTime(e.target.value)}
              />
            </label>
          </div>
        </div>
      </main>
      <footer>
        {error && <div role="alert">{error}</div>}
        <button className="primary" disabled={busy} onClick={() => submit()}>
          <MdCheck />
          {t(busy ? "saving" : row ? "saveChanges" : "saveExpense")}
        </button>
        {row && (
          <button className="danger" disabled={busy} onClick={() => ask(true)}>
            <MdOutlineDelete />
            {t("deleteExpense")}
          </button>
        )}
      </footer>
      {confirm && (
        <Confirm
          title={t("deleteConfirmTitle")}
          yes={t("delete")}
          close={() => ask(false)}
          accept={() => submit(true)}
        >
          {t("deleteConfirmMessage")}
        </Confirm>
      )}
    </div>
  );
}
