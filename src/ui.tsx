import {
  createContext,
  useContext,
  useLayoutEffect,
  useRef,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import {
  MdOutlineShoppingBag,
  MdFavoriteBorder,
  MdOutlineWidgets,
  MdRestaurant,
  MdOutlineChildCare,
  MdOutlineSmartphone,
  MdOutlineDirectionsCar,
  MdOutlineCardGiftcard,
  MdOutlineHome,
  MdPets,
  MdOutlineMenuBook,
  MdFitnessCenter,
  MdFlight,
  MdOutlineSportsEsports,
  MdCheckroom,
  MdOutlineLocalCafe,
  MdOutlineCategory,
  MdClose,
  MdArrowBack,
} from "react-icons/md";
import { amount, icons, defaults, type Category, symbols } from "./domain";
import type { catalog } from "./db";
import type { localize } from "./i18n";
type Context = Awaited<ReturnType<typeof catalog>> &
  ReturnType<typeof localize> & {
    now: Date;
    notice: (s: string, undo?: () => Promise<void>) => void;
    ready: boolean;
    persistent: boolean;
  };
export const AppContext = createContext<Context>(null!);
export function useApp() {
  const ctx = useContext(AppContext);
  const name = (c: Category) =>
    c.name || (defaults.some((d) => d.id === c.id) ? ctx.t(c.id) : c.id);
  const category = (id: string) =>
    ctx.categories.find((c) => c.id === id) ?? {
      id,
      name: id,
      icon: "",
      colorHex: "#716A61",
      archived: true,
    };
  const symbol = symbols[ctx.settings.currency];
  const money = (n: number | bigint) => amount(n) + " " + symbol;
  return { ...ctx, category, name, money, symbol };
}
const glyphs = [
  MdOutlineShoppingBag,
  MdFavoriteBorder,
  MdOutlineWidgets,
  MdRestaurant,
  MdOutlineChildCare,
  MdOutlineSmartphone,
  MdOutlineDirectionsCar,
  MdOutlineCardGiftcard,
  MdOutlineHome,
  MdPets,
  MdOutlineMenuBook,
  MdFitnessCenter,
  MdFlight,
  MdOutlineSportsEsports,
  MdCheckroom,
  MdOutlineLocalCafe,
];
export function Icon({ id }: { id: string }) {
  const Glyph = glyphs[icons.indexOf(id)] || MdOutlineCategory;
  return <Glyph />;
}
export function Avatar({ c }: { c: Category }) {
  return (
    <span
      className="avatar"
      style={{
        color: c.colorHex,
        background: "color-mix(in srgb," + c.colorHex + " 17%,white)",
      }}
    >
      <Icon id={c.icon} />
    </span>
  );
}
export function Title({ children }: { children: ReactNode }) {
  return <h1>{children}</h1>;
}
export function Modal({
  title,
  close,
  children,
  variant = "",
  action,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  variant?: string;
  action?: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const { t } = useApp();
  useLayoutEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return createPortal(
    <dialog
      aria-label={title}
      ref={ref}
      className={variant}
      onCancel={(e) => {
        e.stopPropagation();
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="inside">
        <header>
          {variant === "page" && (
            <button aria-label={t("cancel")} onClick={close}>
              <MdArrowBack />
            </button>
          )}
          <h2>{title}</h2>
          {variant === "page" ? (
            action || <span />
          ) : (
            <button aria-label={t("cancel")} onClick={close}>
              <MdClose />
            </button>
          )}
        </header>
        {children}
      </div>
    </dialog>,
    document.body,
  );
}
export function Confirm({
  title,
  children,
  yes,
  close,
  accept,
}: {
  title: string;
  children: ReactNode;
  yes: string;
  close: () => void;
  accept: () => void;
}) {
  const { t } = useApp();
  return (
    <Modal title={title} close={close}>
      <p>{children}</p>
      <div className="actions">
        <button onClick={close}>{t("cancel")}</button>
        <button className="danger" onClick={accept}>
          {yes}
        </button>
      </div>
    </Modal>
  );
}
