import { useState, useRef, type ReactNode } from "react";
import {
  MdOutlineAccountBalanceWallet,
  MdOutlineLock,
  MdLanguage,
  MdOutlinePayments,
  MdOutlineCategory,
  MdIosShare,
  MdRestore,
  MdCloudQueue,
  MdChevronRight,
  MdOutlineStorage,
  MdInfoOutline,
} from "react-icons/md";
import { useApp, Title, Modal, Confirm } from "./ui";
import { Categories } from "./Categories";
import { symbols, type Currency, type Backup } from "./domain";
import { write, restore, meta, type Meta } from "./db";
import { read, handoff } from "./files";
import * as drive from "./drive";
declare const __VERSION__: string;
function Item({
  icon,
  title,
  hint,
  value,
  click,
}: {
  icon: ReactNode;
  title: string;
  hint?: string;
  value?: string;
  click?: () => void;
}) {
  const content = (
    <>
      <i>{icon}</i>
      <span>
        {title}
        <sub>{hint}</sub>
      </span>
      {value && <em>{value}</em>}
      {click && <MdChevronRight />}
    </>
  );
  return click ? (
    <button className="row" onClick={click}>
      {content}
    </button>
  ) : (
    <div className="row">{content}</div>
  );
}
const languages = new Map([
  ["", "systemLanguage"],
  ["ru", "russian"],
  ["en", "english"],
  ["de", "german"],
  ["es", "spanish"],
]);
export function Settings() {
  const { t, settings, ready, persistent, count, categories, notice, lang } =
    useApp();
  const [panel, set] = useState(""),
    [currency, choose] = useState<Currency>(),
    [busy, lock] = useState(false),
    [connected, connect] = useState(false);
  const [preview, show] = useState<{
      backup: Backup;
      source: string;
      target: Meta;
    }>(),
    [replace, mode] = useState<boolean>(),
    [error, fail] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const close = () => {
    set("");
    fail("");
  };
  const stamp = (n: number | string) => new Date(n).toLocaleString(lang);
  const label = (c: Currency) => c + " (" + symbols[c] + ")";
  async function run(action: () => Promise<void>, fallback = "saveError") {
    if (busy) return;
    lock(true);
    fail("");
    try {
      await action();
    } catch (e) {
      const code = e instanceof Error ? e.message : "";
      if (code === "driveSession") connect(false);
      if (e instanceof DOMException && e.name === "AbortError") return;
      const message = t(
        [
          "restoreInvalid",
          "driveScope",
          "driveSession",
          "offline",
          "noBackupsFound",
          "cancel",
          "restoreCurrencyConflict",
        ].includes(code)
          ? code
          : fallback,
      );
      if (panel || preview) fail(message);
      else notice(message);
    } finally {
      lock(false);
    }
  }
  function apply(c: Currency) {
    choose(undefined);
    run(async () => {
      await write(async (m) => {
        m.currency = c;
      });
      close();
    });
  }
  async function start(backup: Backup, source: string) {
    show({ backup, source, target: await meta() });
    close();
  }
  function commit() {
    if (!preview || replace === undefined) return;
    mode(undefined);
    run(async () => {
      try {
        const counts = await restore(preview.backup, replace, preview.target);
        show(undefined);
        notice(
          t("restoreSuccess", counts) + " · " + t("restoreReplaced", counts),
        );
      } catch (e) {
        if (e instanceof Error && e.message === "stale") {
          show({ ...preview, target: await meta() });
          fail(t("stale"));
        } else throw e;
      }
    }, "restoreFailed");
  }
  const warning = error && <div role="alert">{error}</div>;
  const last = (n?: number) =>
    n ? t("driveLastBackup", { stamp: stamp(n) }) : t("driveNoBackupsYet");
  return (
    <main className="settings" aria-busy={busy}>
      <Title>{t("settings")}</Title>
      <div className="brand">
        <i>
          <MdOutlineAccountBalanceWallet />
        </i>
        <span>
          {t("appName")}
          <sub>{t("privacyDescription")}</sub>
        </span>
        <MdOutlineLock />
      </div>
      <small>{t("generalPreferences")}</small>
      <div className="card">
        <Item
          icon={<MdLanguage />}
          title={t("language")}
          hint={t("languageDescription")}
          value={t(languages.get(settings.language)!)}
          click={() => set("language")}
        />
        <Item
          icon={<MdOutlinePayments />}
          title={t("baseCurrency")}
          hint={t("baseCurrencyHint")}
          value={label(settings.currency)}
          click={() => set("baseCurrency")}
        />
        <Item
          icon={<MdOutlineCategory />}
          title={t("manageCategories")}
          hint={t("categoriesDescription")}
          value={String(categories.filter((c) => !c.archived).length)}
          click={() => set("categories")}
        />
      </div>
      <small>{t("securityBackups")}</small>
      <div className="card">
        <Item
          icon={<MdIosShare />}
          title={t("exportExpenses")}
          hint={t("exportExpensesHint")}
          click={() => set("exportExpenses")}
        />
        <Item
          icon={<MdRestore />}
          title={t("restoreExpenses")}
          hint={busy ? t("loading") : t("restoreExpensesHint")}
          click={() => input.current?.click()}
        />
        <input
          hidden
          ref={input}
          type="file"
          accept=".json,application/json"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file)
              run(
                async () => start(await read(file), file.name),
                "restoreInvalid",
              );
          }}
        />
      </div>
      <small>{t("cloudBackup")}</small>
      <div className="card">
        <Item
          icon={<MdCloudQueue />}
          title={t("googleDrive")}
          hint={t(
            !drive.client
              ? "driveNotConfigured"
              : connected
                ? "connected"
                : "driveConnectHint",
          )}
          click={drive.client ? () => set("googleDrive") : undefined}
        />
      </div>
      <small>{t("aboutIntegrity")}</small>
      <div className="card">
        <Item
          icon={<MdOutlineStorage />}
          title={t("localStorage")}
          hint={
            t(ready ? "ready" : "waiting") +
            " · " +
            t(persistent ? "persistent" : "temporary")
          }
        />
        <Item
          icon={<MdIosShare />}
          title={t("exportJson")}
          hint={
            last(settings.file) + (settings.file ? " · " + t("handoff") : "")
          }
        />
        <Item
          icon={<MdOutlineLock />}
          title={t("privacyTitle")}
          hint={t("privacyFooter")}
        />
        <Item
          icon={<MdInfoOutline />}
          title={t("appVersion")}
          value={__VERSION__}
        />
      </div>
      {settings.revision !== settings.backed && settings.revision > 0 && (
        <p>{t("backup")}</p>
      )}
      {panel === "categories" && <Categories close={close} />}
      {panel && panel !== "categories" && (
        <Modal title={t(panel)} close={close}>
          <div className="choices" inert={busy}>
            {panel === "language" &&
              Array.from(languages, ([code, key]) => (
                <button
                  key={key}
                  aria-pressed={settings.language === code}
                  onClick={() =>
                    run(async () => {
                      await write(async (m) => {
                        m.language = code;
                      }, false);
                      close();
                    })
                  }
                >
                  {t(key)}
                </button>
              ))}
            {panel === "baseCurrency" &&
              (Object.keys(symbols) as Currency[]).map((c) => (
                <button
                  key={c}
                  aria-pressed={c === settings.currency}
                  onClick={() =>
                    c === settings.currency
                      ? close()
                      : count
                        ? choose(c)
                        : apply(c)
                  }
                >
                  {label(c)}
                </button>
              ))}
            {panel === "exportExpenses" && (
              <>
                {["exportJson", "exportCsv"].map((key, i) => (
                  <button
                    key={key}
                    onClick={() =>
                      run(async () => {
                        await handoff(!!i);
                        close();
                        notice(t("handoff"));
                      }, "exportError")
                    }
                  >
                    {t(key)}
                  </button>
                ))}
                <p>{t("csv")}</p>
              </>
            )}
            {panel === "googleDrive" && (
              <>
                {!connected ? (
                  <button
                    onClick={() =>
                      run(async () => {
                        await drive.login();
                        connect(true);
                      }, "driveErrorGeneric")
                    }
                  >
                    {t("driveConnectHint")}
                  </button>
                ) : (
                  <>
                    <button
                      onClick={() =>
                        run(async () => {
                          await handoff(false, drive.upload);
                          close();
                          notice(t("backupSaved"));
                        }, "backupFailed")
                      }
                    >
                      {t("driveBackupNow")}
                    </button>
                    <button
                      onClick={() =>
                        run(
                          async () =>
                            start(await drive.latest(), t("googleDrive")),
                          "driveErrorGeneric",
                        )
                      }
                    >
                      {t("driveRestoreLatest")}
                    </button>
                    <button
                      onClick={() => {
                        drive.logout();
                        connect(false);
                        close();
                      }}
                    >
                      {t("driveSignOut")}
                    </button>
                  </>
                )}
                <p>{last(settings.drive)}</p>
              </>
            )}
          </div>
          {busy && t("loading")}
          {warning}
        </Modal>
      )}
      {currency && (
        <Confirm
          title={label(currency)}
          yes={t("apply")}
          close={() => choose(undefined)}
          accept={() => apply(currency)}
        >
          {t("currencyWarning")}
        </Confirm>
      )}
      {preview && (
        <Modal
          title={t("restoreChooseMode")}
          close={() => {
            if (!busy) {
              show(undefined);
              fail("");
            }
          }}
        >
          <p>
            {preview.source}{" "}
            {preview.backup.exportedAt && stamp(preview.backup.exportedAt)}
          </p>
          {t("restorePreview", { count: preview.backup.expenses.length })} ·{" "}
          {preview.backup.currency}
          <br />
          {t("restoreExisting", { count })} · {settings.currency}
          <div className="choices">
            {[false, true].map((r) => {
              const conflict =
                !r && !!count && settings.currency !== preview.backup.currency;
              return (
                <button
                  key={String(r)}
                  disabled={busy || conflict}
                  onClick={() => mode(r)}
                >
                  {t(r ? "restoreReplace" : "restoreMerge")}
                  <sub>
                    {t(
                      conflict
                        ? "restoreCurrencyConflict"
                        : r
                          ? "restoreReplaceHint"
                          : "restoreMergeHint",
                    )}
                  </sub>
                </button>
              );
            })}
          </div>
          {busy && t("loading")}
          {warning}
          <div className="actions">
            <button disabled={busy} onClick={() => show(undefined)}>
              {t("cancel")}
            </button>
          </div>
          {replace !== undefined && (
            <Confirm
              title={t(replace ? "restoreReplace" : "restoreMerge")}
              close={() => mode(undefined)}
              yes={t("restoreConfirm")}
              accept={commit}
            >
              {t(replace ? "restoreWarning" : "restoreMergeHint")}{" "}
              {settings.currency !== preview.backup.currency &&
                t("currencyMismatch", { code: preview.backup.currency })}
            </Confirm>
          )}
        </Modal>
      )}
    </main>
  );
}
