import { IntlMessageFormat } from "intl-messageformat";
const files = import.meta.glob("../reference/l10n/*.arb", {
  query: "?raw",
  import: "default",
  eager: true,
});
const messages: Record<string, Record<string, string>> = {};
for (const [path, data] of Object.entries(files))
  messages[path.slice(-6, -4)] = JSON.parse(String(data));
const extra: Record<string, string[]> = {
  install: [
    "Safari → Share → Add to Home Screen",
    "Safari → Поделиться → На экран «Домой»",
    "Safari → Teilen → Zum Home-Bildschirm",
    "Safari → Compartir → Añadir a inicio",
  ],
  ready: [
    "Ready offline",
    "Готово к работе офлайн",
    "Offline verfügbar",
    "Disponible sin conexión",
  ],
  waiting: [
    "Offline start unconfirmed",
    "Автономный запуск не подтверждён",
    "Offline-Start unbestätigt",
    "Inicio sin conexión sin confirmar",
  ],
  persistent: [
    "Persistent storage granted",
    "Постоянное хранение разрешено",
    "Dauerhafter Speicher gewährt",
    "Almacenamiento persistente concedido",
  ],
  temporary: [
    "Storage may be cleared",
    "Данные могут быть удалены",
    "Speicher kann gelöscht werden",
    "Los datos se pueden borrar",
  ],
  backup: [
    "Keep a separate backup after changes.",
    "После изменений сохраняйте внешнюю копию.",
    "Nach Änderungen extern sichern.",
    "Guarda una copia externa tras cada cambio.",
  ],
  handoff: [
    "File handed off. Check the saved copy.",
    "Файл передан. Проверьте копию.",
    "Datei übergeben. Kopie prüfen.",
    "Archivo enviado. Verifica la copia.",
  ],
  csv: [
    "CSV is for inspection only. Import as text to avoid formulas.",
    "CSV только для просмотра. Импортируйте как текст во избежание формул.",
    "CSV nur zur Ansicht. Als Text importieren, um Formeln zu vermeiden.",
    "CSV solo para consulta. Importa como texto para evitar fórmulas.",
  ],
  loading: ["Loading…", "Загрузка…", "Laden…", "Cargando…"],
  retry: ["Retry", "Повторить", "Erneut versuchen", "Reintentar"],
  update: [
    "Update available. Reload",
    "Обновление готово. Перезапустить",
    "Update verfügbar. Neu laden",
    "Actualización disponible. Recargar",
  ],
  offline: ["Offline", "Нет сети", "Offline", "Sin conexión"],
  connected: ["Connected", "Подключено", "Verbunden", "Conectado"],
  stale: [
    "Data changed. Check again.",
    "Данные изменились. Проверьте снова.",
    "Daten geändert. Erneut prüfen.",
    "Datos modificados. Revisa de nuevo.",
  ],
  blocked: [
    "Close other tabs and reload",
    "Закройте другие вкладки и обновите",
    "Andere Tabs schließen und neu laden",
    "Cierra las otras pestañas y recarga",
  ],
};
export function localize(language = "") {
  const preferred = (language || navigator.language).split("-")[0];
  const lang = Object.hasOwn(messages, preferred) ? preferred : "en";
  function t(key: string, args?: Record<string, string | number>) {
    const value =
      extra[key]?.[["en", "ru", "de", "es"].indexOf(lang)] ??
      messages[lang][key] ??
      messages.en[key] ??
      key;
    return args
      ? String(new IntlMessageFormat(value, lang).format(args))
      : value;
  }
  return {
    lang,
    t,
    fmt: (d: Date, opts: Intl.DateTimeFormatOptions) =>
      d.toLocaleString(lang, opts),
  };
}
