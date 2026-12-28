import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useLiveQuery } from "dexie-react-hooks";
import {
  MdArrowUpward,
  MdChevronRight,
  MdKeyboardArrowDown,
  MdKeyboardArrowUp,
} from "react-icons/md";
import { total, month, start, dateKey, percent, type Expense } from "./domain";
import { range, remove } from "./db";
import { Modal, Title, Avatar, useApp } from "./ui";
import { Form } from "./Form";

function MonthWheel({
  m,
  change,
  active,
}: {
  m: number;
  change: (m: number) => void;
  active: boolean;
}) {
  const { now, fmt, t } = useApp();
  const ref = useRef<HTMLDivElement>(null),
    timer = useRef(0);
  const max = month(now);
  useLayoutEffect(() => {
    const el = ref.current!;
    const center = () => {
      clearTimeout(timer.current);
      el.scrollLeft = el.clientWidth;
    };
    center();
    const ro = new ResizeObserver(center);
    ro.observe(el);
    return () => {
      ro.disconnect();
      clearTimeout(timer.current);
    };
  }, [m, active]);
  return (
    <div
      ref={ref}
      className="wheel"
      onScroll={(e) => {
        const el = e.currentTarget;
        clearTimeout(timer.current);
        timer.current = window.setTimeout(() => {
          if (el.clientWidth) {
            const delta = Math.round((el.scrollLeft * 3) / el.clientWidth) - 3;
            if (delta && m + delta <= max) change(m + delta);
            else el.scrollLeft = el.clientWidth;
          }
        }, 130);
      }}
    >
      {Array.from({ length: 9 }, (_, i) => m + i - 4).map((n) => (
        <button
          key={n}
          disabled={n > max || n < 0}
          tabIndex={Math.abs(n - m) > 1 ? -1 : 0}
          aria-label={
            n === m ? undefined : t(n < m ? "previousMonth" : "nextMonth")
          }
          onClick={() => change(n)}
          aria-current={n === m ? "date" : undefined}
        >
          {fmt(start(n), { month: "long" })}
          {n === m && <span>{start(m).getFullYear()}</span>}
        </button>
      ))}
    </div>
  );
}
function usePeriod(active: boolean, months: number) {
  const { now, t } = useApp();
  const [selected, set] = useState<number>(),
    [retry, refresh] = useState(0);
  const current = month(now),
    m = Math.min(selected ?? current, current);
  const main = useRef<HTMLElement>(null);
  const [visited, visit] = useState(false);
  useEffect(() => {
    if (active) visit(true);
  }, [active]);
  const rows = useLiveQuery(
    () =>
      visited ? range(m, months).catch(() => null) : Promise.resolve(undefined),
    [visited, m, retry, +start(m), now.getTimezoneOffset()],
  );
  const wheel = (
    <MonthWheel
      m={m}
      active={active}
      change={(n) => {
        if (n !== m) {
          set(n === current ? undefined : n);
          main.current!.scrollTop = 0;
        }
      }}
    />
  );
  const state =
    rows === null ? (
      <button onClick={() => refresh(retry + 1)}>
        {t("historyError")} · {t("retry")}
      </button>
    ) : !rows ? (
      <p>{t("loading")}</p>
    ) : null;
  return { main, wheel, m, rows, state, current };
}
function note(e: Expense, tags: Map<string, string>) {
  return [...e.tagIds.map((id) => tags.get(id)), e.comment]
    .filter(Boolean)
    .join(" · ");
}
function Swipe({
  children,
  erase,
}: {
  children: ReactNode;
  erase: () => void;
}) {
  const x = useRef(0),
    y = useRef(0),
    direction = useRef<"pending" | "left" | "ignore">("ignore"),
    offset = useRef(0),
    [dx, renderOffset] = useState(0);
  function move(n: number) {
    offset.current = n;
    renderOffset(n);
  }
  return (
    <div
      className={dx < 0 ? "swipe swiping" : "swipe"}
      onTouchStart={(e) => {
        move(0);
        direction.current = e.touches.length === 1 ? "pending" : "ignore";
        x.current = e.touches[0].clientX;
        y.current = e.touches[0].clientY;
      }}
      onTouchMove={(e) => {
        if (direction.current === "ignore") return;
        const touch = e.touches[0];
        const horizontal = touch.clientX - x.current;
        const vertical = Math.abs(touch.clientY - y.current);
        // Decide once per gesture so vertical scrolling cannot turn into deletion.
        if (direction.current === "pending") {
          if (Math.max(Math.abs(horizontal), vertical) < 12) return;
          direction.current = -horizontal > 1.5 * vertical ? "left" : "ignore";
        }
        if (vertical > 40 || e.touches.length !== 1)
          direction.current = "ignore";
        move(direction.current === "left" ? Math.min(0, horizontal) : 0);
      }}
      onTouchCancel={() => {
        direction.current = "ignore";
        move(0);
      }}
      onTouchEnd={() => {
        if (direction.current === "left" && offset.current < -90) erase();
        direction.current = "ignore";
        move(0);
      }}
    >
      <div style={dx ? { transform: "translateX(" + dx + "px)" } : undefined}>
        {children}
      </div>
    </div>
  );
}
export function History({ active }: { active: boolean }) {
  const { main, wheel, rows, state, m } = usePeriod(active, 1);
  const { t, fmt, category, name, money, tags, now, notice } = useApp();
  const [filter, set] = useState(""),
    [edit, open] = useState<Expense>(),
    [limit, more] = useState(50),
    [top, show] = useState(false);
  const labels = new Map(tags.map((v) => [v.id, v.name]));
  const used = new Set(rows?.flatMap((e) => e.tagIds));
  const chosen = used.has(filter) ? filter : "";
  useEffect(() => {
    if (rows && filter && !chosen) set("");
  }, [rows, filter, chosen]);
  const list = chosen ? rows?.filter((e) => e.tagIds.includes(chosen)) : rows;
  const groups = new Map<string, Expense[]>();
  for (const e of list || []) {
    const d = dateKey(new Date(e.spentAt));
    if (!groups.has(d)) groups.set(d, []);
    groups.get(d)!.push(e);
  }
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  let left = limit;
  return (
    <>
      <main
        ref={main}
        onScroll={(e) => {
          const el = e.currentTarget;
          show(el.scrollTop > 350);
          if (el.scrollTop + el.clientHeight > el.scrollHeight - 400)
            more(limit + 50);
        }}
      >
        <Title>{t("history")}</Title>
        {wheel}
        {state ||
          (!rows?.length ? (
            <p>{t("noMonthExpenses")}</p>
          ) : (
            <>
              {!!used.size && (
                <div className="filters" key={m}>
                  {[
                    "",
                    ...tags
                      .filter((v) => used.has(v.id))
                      .sort((a, b) => a.name.localeCompare(b.name))
                      .map((v) => v.id),
                  ].map((id) => (
                    <button
                      aria-pressed={id === chosen}
                      key={id}
                      onClick={() => set(id)}
                    >
                      {id ? labels.get(id) : t("allTags")}
                    </button>
                  ))}
                </div>
              )}
              <div className="summary">
                <b>{money(total(list!))}</b>
                <span>{t("expensesCount", { count: list!.length })}</span>
              </div>
              <div className="card days">
                {Array.from(groups, ([d, items]) => {
                  if (left <= 0) return null;
                  const visible = items.slice(0, left);
                  left -= items.length;
                  return (
                    <div key={d}>
                      <small>
                        {d === dateKey(now)
                          ? t("today")
                          : d === dateKey(yesterday)
                            ? t("yesterday")
                            : fmt(new Date(items[0].spentAt), {
                                weekday: "short",
                                day: "numeric",
                                month: "short",
                              })}
                        <span>{money(total(items))}</span>
                      </small>
                      {visible.map((e) => {
                        const c = category(e.categoryId);
                        return (
                          <Swipe
                            key={e.id}
                            erase={async () => {
                              try {
                                notice(t("expenseDeleted"), await remove(e));
                              } catch {
                                notice(t("deleteError"));
                              }
                            }}
                          >
                            <button className="row" onClick={() => open(e)}>
                              <Avatar c={c} />
                              <span>
                                {name(c)}
                                <sub>{note(e, labels)}</sub>
                              </span>
                              <b>
                                {money(e.amountKopecks)}
                                <sub>
                                  {fmt(new Date(e.spentAt), {
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  })}
                                </sub>
                              </b>
                              <MdChevronRight />
                            </button>
                          </Swipe>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </>
          ))}
      </main>
      {top && (
        <button
          className="top"
          aria-label={t("backToTop")}
          onClick={() => (main.current!.scrollTop = 0)}
        >
          <MdArrowUpward />
        </button>
      )}
      {edit && (
        <Modal
          variant="page"
          title={t("editExpense")}
          close={() => open(undefined)}
        >
          <Form row={edit} close={() => open(undefined)} />
        </Modal>
      )}
    </>
  );
}
export function Stats({ active }: { active: boolean }) {
  const { main, wheel, rows, state, m, current } = usePeriod(active, 6);
  const { t, fmt, category, name, money, tags, now } = useApp();
  const [selection, pick] = useState(5),
    [expanded, expand] = useState("");
  useEffect(() => {
    pick(5);
    expand("");
  }, [m]);
  const buckets = Array.from({ length: 6 }, () => [] as Expense[]);
  for (const row of rows || [])
    buckets[month(new Date(row.spentAt)) - m + 5]?.push(row);
  const values = buckets.map(total),
    peak = values.reduce((a, b) => (a > b ? a : b), 1n);
  const sum = values[5],
    prev = values[4],
    delta = percent(sum > prev ? sum - prev : prev - sum, prev);
  const groups = new Map<string, Expense[]>();
  for (const e of buckets[5]) {
    if (!groups.has(e.categoryId)) groups.set(e.categoryId, []);
    groups.get(e.categoryId)!.push(e);
  }
  const cats = Array.from(groups, ([id, items]) => ({
    c: category(id),
    items,
    value: total(items),
  })).sort((a, b) => Number(b.value - a.value));
  const labels = new Map(tags.map((v) => [v.id, v.name]));
  const full = (i: number) =>
    fmt(start(m - 5 + i), { month: "long", year: "numeric" });
  return (
    <main className="stats" ref={main}>
      <Title>{t("statistics")}</Title>
      {wheel}
      {state || (
        <>
          <div className="card hero">
            <small>{t("totalSpent")}</small>
            <strong>{money(sum)}</strong>
            {prev > 0n && (
              <sub>
                {delta
                  ? t(sum > prev ? "deltaMorePercent" : "deltaLessPercent", {
                      percent: String(delta),
                    })
                  : t("deltaSame")}
              </sub>
            )}
            <div className="metrics">
              {[
                money(
                  sum /
                    BigInt(
                      m === current
                        ? now.getDate()
                        : new Date(+start(m + 1) - 1).getDate(),
                    ),
                ),
                buckets[5].length,
                cats.length,
              ].map((v, i) => (
                <div key={i}>
                  <b>{v}</b>
                  <small>
                    {t(["averagePerDay", "transactions", "categoriesLabel"][i])}
                  </small>
                </div>
              ))}
            </div>
          </div>
          <div className="card">
            <h3>{t("monthlySpending")}</h3>
            <div className="chart">
              {values.map((v, i) => (
                <button
                  key={i}
                  aria-label={full(i) + " " + money(v)}
                  aria-pressed={selection === i}
                  onClick={() => pick(i)}
                >
                  <span style={{ height: Number((v * 104n) / peak) + "px" }} />
                  {fmt(start(m - 5 + i), { month: "short" })}
                </button>
              ))}
            </div>
            <div className="legend">
              {full(selection)}
              <b>{money(values[selection])}</b>
            </div>
          </div>
          {sum === 0n ? (
            <p>{t("noMonthExpenses")}</p>
          ) : (
            <div className="card">
              <h3>{t("topCategories")}</h3>
              <div className="tracks">
                {cats.map(({ c, value }) => (
                  <span
                    key={c.id}
                    style={{ background: c.colorHex, flex: Number(value) }}
                  />
                ))}
              </div>
              {cats.map(({ c, items, value }) => (
                <div key={c.id}>
                  <button
                    className="row"
                    aria-expanded={expanded === c.id}
                    onClick={() => expand(expanded === c.id ? "" : c.id)}
                  >
                    <Avatar c={c} />
                    <span>
                      {name(c)}
                      <sub>{String(percent(value, sum))}%</sub>
                    </span>
                    <b>{money(value)}</b>
                    {expanded === c.id ? (
                      <MdKeyboardArrowUp />
                    ) : (
                      <MdKeyboardArrowDown />
                    )}
                  </button>
                  {expanded === c.id && (
                    <div className="operations">
                      {items.map((e) => (
                        <div key={e.id}>
                          <time>
                            {fmt(new Date(e.spentAt), {
                              day: "numeric",
                              month: "short",
                            })}
                          </time>
                          <span>{note(e, labels)}</span>
                          <b>{money(e.amountKopecks)}</b>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </main>
  );
}
