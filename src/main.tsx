import { useEffect, useState, useRef } from "react";
import { createRoot } from "react-dom/client";
import { useLiveQuery } from "dexie-react-hooks";
import { registerSW } from "virtual:pwa-register";
import {
  MdOutlineAddCircleOutline,
  MdOutlineReceiptLong,
  MdOutlinePieChart,
  MdTune,
  MdClose,
} from "react-icons/md";
import { catalog, probe, db } from "./db";
import { localize } from "./i18n";
import { AppContext } from "./ui";
import { Form } from "./Form";
import { History, Stats } from "./Reports";
import { Settings } from "./Settings";
import "./style.css";
const tabs = ["add", "history", "statistics", "settings"];
function dismissed() {
  try {
    return !!localStorage.dismissed;
  } catch {
    return false;
  }
}
const standalone = matchMedia("(display-mode: standalone)").matches;
function App() {
  const [tab, setTab] = useState(0),
    [now, tick] = useState(new Date()),
    [ready, setReady] = useState(false),
    [persistent, persist] = useState(false),
    [upgrade, setUpgrade] = useState(false),
    [blocked, setBlocked] = useState(false),
    [retry, setRetry] = useState(0);
  const [hint, setHint] = useState(
    !standalone && /iPhone|iPad/.test(navigator.userAgent) && !dismissed(),
  );
  const [dirty, setDirty] = useState(false);
  const [toast, setToast] = useState<{
    s: string;
    undo?: () => Promise<void>;
  }>();
  const timer = useRef(0);
  const data = useLiveQuery(() => catalog().catch(() => null), [retry]);
  const i18n = localize(data?.settings.language),
    { t } = i18n;
  function notice(s: string, undo?: () => Promise<void>) {
    setToast({ s, undo });
    clearTimeout(timer.current);
    timer.current = window.setTimeout(
      () => setToast(undefined),
      undo ? 7000 : 3200,
    );
  }
  useEffect(() => {
    db.on("blocked", () => setBlocked(true));
    db.on("versionchange", () => {
      db.close();
      setBlocked(true);
    });
    const refresh = () => tick(new Date());
    const interval = setInterval(refresh, 10000);
    window.addEventListener("pageshow", refresh);
    document.addEventListener("visibilitychange", refresh);
    const vv = window.visualViewport;
    function resize() {
      if (!vv || vv.scale !== 1) return;
      document.documentElement.style.setProperty("--height", vv.height + "px");
      document.documentElement.style.setProperty(
        "--offset",
        vv.offsetTop + "px",
      );
      document.body.classList.toggle("keyboard", innerHeight - vv.height > 100);
      if (document.activeElement instanceof HTMLInputElement)
        document.activeElement.scrollIntoView({ block: "nearest" });
    }
    resize();
    vv?.addEventListener("resize", resize);
    vv?.addEventListener("scroll", resize);
    async function storage() {
      try {
        persist(
          (await navigator.storage.persisted()) ||
            (await navigator.storage.persist()),
        );
      } catch {
        persist(false);
      }
    }
    storage();
    if (import.meta.env.PROD) {
      registerSW({
        onNeedRefresh: () => setUpgrade(true),
        onRegisterError: () => setReady(false),
      });
      navigator.serviceWorker?.ready
        .then(async (reg) => {
          if (
            reg.active &&
            (await caches.match(import.meta.env.BASE_URL + "index.html", {
              ignoreSearch: true,
            }))
          ) {
            await probe();
            setReady(true);
          }
        })
        .catch(() => setReady(false));
    }
    return () => {
      clearInterval(interval);
      window.removeEventListener("pageshow", refresh);
      document.removeEventListener("visibilitychange", refresh);
      vv?.removeEventListener("resize", resize);
      vv?.removeEventListener("scroll", resize);
    };
  }, []);
  useEffect(() => {
    document.documentElement.lang = i18n.lang;
  }, [i18n.lang]);
  if (!data || blocked)
    return (
      <main>
        <p>
          {t(blocked ? "blocked" : data === null ? "historyError" : "loading")}
        </p>
        <button
          onClick={() => (blocked ? location.reload() : setRetry(retry + 1))}
        >
          {t("retry")}
        </button>
      </main>
    );
  return (
    <AppContext.Provider
      value={{ ...data, ...i18n, now, notice, ready, persistent }}
    >
      {hint && (
        <aside>
          {t("install")}
          <button
            aria-label={t("cancel")}
            onClick={() => {
              setHint(false);
              try {
                localStorage.dismissed = "1";
              } catch {
                /* private mode */
              }
            }}
          >
            <MdClose />
          </button>
        </aside>
      )}
      {upgrade && !dirty && (
        <button
          onClick={async () => {
            if (document.querySelector("dialog,[aria-busy=true]")) return;
            const reg = await navigator.serviceWorker.getRegistration();
            navigator.serviceWorker.addEventListener(
              "controllerchange",
              () => location.reload(),
              { once: true },
            );
            reg?.waiting?.postMessage({ type: "SKIP_WAITING" });
          }}
        >
          {t("update")}
        </button>
      )}
      <section hidden={tab !== 0}>
        <Form onDirty={setDirty} />
      </section>
      <section hidden={tab !== 1}>
        <History active={tab === 1} />
      </section>
      <section hidden={tab !== 2}>
        <Stats active={tab === 2} />
      </section>
      <section hidden={tab !== 3}>
        <Settings />
      </section>
      {toast && (
        <aside className="toast" role="status">
          {toast.s}
          {toast.undo && (
            <button
              onClick={() => {
                setToast(undefined);
                toast.undo!().catch(() => notice(t("saveError")));
              }}
            >
              {t("undo")}
            </button>
          )}
        </aside>
      )}
      <nav>
        {[
          MdOutlineAddCircleOutline,
          MdOutlineReceiptLong,
          MdOutlinePieChart,
          MdTune,
        ].map((Glyph, i) => (
          <button
            key={i}
            aria-current={tab === i ? "page" : undefined}
            onClick={() => setTab(i)}
          >
            <Glyph />
            {t(tabs[i])}
          </button>
        ))}
      </nav>
    </AppContext.Provider>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
