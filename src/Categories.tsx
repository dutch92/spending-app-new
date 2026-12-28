import { useState } from "react";
import { MdAdd, MdClose, MdMoreHoriz } from "react-icons/md";
import { useLiveQuery } from "dexie-react-hooks";
import { db, write, range } from "./db";
import { colors, icons, total, month, type Category } from "./domain";
import { Avatar, Confirm, Modal, Icon, useApp } from "./ui";
export function Categories({ close }: { close: () => void }) {
  const { t, categories, name, lang, usage } = useApp();
  const [draft, set] = useState<Category>();
  return (
    <Modal
      title={t("categoriesManageTitle")}
      close={close}
      variant="page"
      action={
        <button
          className="plus"
          aria-label={t("categoryAdd")}
          onClick={() =>
            set({
              id: "",
              name: "",
              icon: "grid",
              colorHex: colors[0],
              archived: false,
            })
          }
        >
          <MdAdd />
        </button>
      }
    >
      <main>
        <div className="card manager">
          {categories
            .slice()
            .sort(
              (a, b) =>
                Number(a.archived) - Number(b.archived) ||
                name(a).localeCompare(name(b), lang),
            )
            .map((c) => (
              <button key={c.id} className="row" onClick={() => set(c)}>
                <Avatar c={c} />
                <span>
                  {name(c)}
                  <sub>
                    {c.archived ? t("categoryArchived") + " · " : ""}
                    {t("expensesCount", { count: usage.get(c.id) ?? 0 })}
                  </sub>
                </span>
                <MdMoreHoriz />
              </button>
            ))}
        </div>
      </main>
      {draft && <Editor initial={draft} close={() => set(undefined)} />}
    </Modal>
  );
}
function Editor({ initial, close }: { initial: Category; close: () => void }) {
  const { t, name, now, money } = useApp();
  const [c, set] = useState({
      ...initial,
      name: initial.id ? name(initial) : "",
    }),
    [confirm, ask] = useState(false),
    [error, fail] = useState(""),
    [busy, lock] = useState(false);
  const m = month(now);
  const items =
    useLiveQuery(
      async () => (await range(m)).filter((e) => e.categoryId === c.id),
      [m, c.id],
    ) || [];
  async function commit(archive = false) {
    if (!archive && (!c.name.trim() || c.name.length > 40))
      return fail(t("categoryNameInvalid"));
    lock(true);
    ask(false);
    try {
      await write(async () => {
        if (c.id && !(await db.categories.get(c.id))) throw Error();
        await db.categories.put(
          archive
            ? { ...initial, archived: !initial.archived }
            : {
                ...c,
                id: c.id || crypto.randomUUID(),
                name:
                  c.name.trim() === name(initial)
                    ? initial.name
                    : c.name.trim(),
              },
        );
      });
      close();
    } catch {
      fail(t("categoryError"));
    } finally {
      lock(false);
    }
  }
  return (
    <Modal
      variant="sheet"
      title={t(c.id ? "categoryEdit" : "categoryNew")}
      close={close}
    >
      <main>
        <div className="card row">
          <Avatar c={c} />
          <span>
            {c.name.trim() || t("categoryNew")}
            <sub>
              {items.length
                ? t("expensesCount", { count: items.length })
                : t("noMonthExpenses")}
            </sub>
          </span>
          <b>{money(total(items))}</b>
        </div>
        <small>
          {t("categoryName")}
          <span>{c.name.length}/40</span>
        </small>
        <div className="field">
          <input
            maxLength={40}
            aria-label={t("categoryName")}
            placeholder={t("categoryName")}
            value={c.name}
            onChange={(e) => set({ ...c, name: e.target.value })}
          />
          {c.name && (
            <button
              aria-label={t("delete")}
              onClick={() => set({ ...c, name: "" })}
            >
              <MdClose />
            </button>
          )}
        </div>
        <small>{t("categoryIcon")}</small>
        <div className="palette">
          {icons.map((id) => (
            <button
              key={id}
              aria-label={id}
              aria-pressed={c.icon === id}
              onClick={() => set({ ...c, icon: id })}
            >
              <Icon id={id} />
            </button>
          ))}
        </div>
        <small>{t("categoryColor")}</small>
        <div className="palette colors">
          {colors.map((color) => (
            <button
              key={color}
              aria-label={color}
              style={{ color }}
              aria-pressed={c.colorHex === color}
              onClick={() => set({ ...c, colorHex: color })}
            />
          ))}
        </div>
        {c.id && (
          <button
            className="danger"
            onClick={() => (c.archived ? commit(true) : ask(true))}
          >
            {t(c.archived ? "categoryRestore" : "categoryArchive")}
          </button>
        )}
      </main>
      <footer>
        {error && <div role="alert">{error}</div>}
        <button disabled={busy} className="primary" onClick={() => commit()}>
          {t(c.id ? "saveChanges" : "categoryAdd")}
        </button>
      </footer>
      {confirm && (
        <Confirm
          title={t("categoryArchive")}
          yes={t("categoryArchive")}
          close={() => ask(false)}
          accept={() => commit(true)}
        >
          {t("categoryArchiveHint")}
        </Confirm>
      )}
    </Modal>
  );
}
