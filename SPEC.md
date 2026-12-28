# Spending App · Web specification

Target repository [dutch92/spending-app-new](https://github.com/dutch92/spending-app-new) · Source Flutter build 21 in `spending-app-flutter` at `9247ab4` · 2026-12-28

## 1. What ships

Give Alex the same daily expense tracker as a Home Screen web app on iPhone, without Xcode, provisioning profiles or weekly reinstalls. Open directly on Add. A returning user can record a purchase with one hand in seconds, close the app immediately after confirmation and find it in History offline. No registration, analytics, remote database, bank connection or automatic sync. Google Drive is optional and user initiated.

The baseline includes the six-month chart. Preserve the existing visual language, gestures, labels and data. Voice entry, subscriptions, budgets, currency conversion, dark mode and a desktop dashboard are outside this migration. Keep the native app usable until the handover checks pass.

**Release gates.** Local beta requires all four tabs, install, offline restart, file migration and recovery on the actual iPhone. Full parity additionally requires Google Drive upload and restore verified in standalone mode. Track these separately. A working browser tab alone is insufficient.

## 2. Install, migrate and recover

1. While the native app opens, export JSON to Files. Keep an untouched copy outside both apps. Record currency, row count and two month totals. CSV is for inspection only.
2. Open the permanent HTTPS URL in Safari. Use Share → Add to Home Screen → Open as Web App → Add. Launch **from the icon** online once. Show a short install hint in browser mode, dismissible without blocking the form. Never assume Safari and the installed app share local data.
3. Confirm the shell is cached and a database write/read probe succeeds in the installed context. Offer Restore in Settings. Pick the JSON from Files, check the preview and explicitly confirm replacement on the fresh installation.
4. Compare counts, exact totals, oldest and newest dates, archived/custom categories, comments and tag links. Re-export and compare by stable ID, ignoring ordering and export time. Select language separately. It is absent from the backup.
5. Turn on airplane mode, fully close, reopen from the icon, add and edit a test purchase, confirm totals, delete it and reopen. Test the exported file in an isolated Flutter test database. Keep only one active ledger after cutover. Merge skips matching IDs, so it cannot sync edits or deletions.
6. If recovery is needed, preserve both exports first. Restore the verified latest snapshot into a fresh installation or tested native copy. Never erase the source as part of migration. For a domain move, export before the move and import on the new origin.

Web storage can be evicted or cleared. Show the real persistence status when available and the last successful Drive upload or file handoff time. File sharing cannot prove a durable copy exists. Remind users to keep an external backup after changes. Never claim permanent storage. See [Apple installation guidance](https://support.apple.com/guide/iphone/turn-a-website-into-an-app-iph42ab2f3a7/ios) and [WebKit storage policy](https://webkit.org/blog/14403/updates-to-storage-policy/).

## 3. Screen contracts

Keep four bottom tabs in order. Retain tab scroll, selected months and unsaved form state across tab switches. A modal closes before its parent. Return focus to the originating control. Refresh visible data after every committed write, including restore. Provide loading, empty, retryable error and pending states in each language.

### Add

- Large decimal text input with always visible currency suffix. Tapping the suffix focuses the field. Accept paste and decimal keyboards. Avoid iOS input zoom. Require positive amount and an active category.
- Order active categories by all-time usage descending, then ID ascending. Four columns, 72 px tiles, 8 px gap. Up to eight show fully. Above eight show one row plus an 18 px fading peek. All N expands the whole grid and Show fewer collapses it. Hidden tiles must leave the focus order. Selecting a category dismisses the keyboard.
- Offer up to six tags for that category by descending usage then newest creation. Support multiple tags, custom entry and removal. Trim, collapse internal whitespace, deduplicate case-insensitively and preserve display spelling. Limit each to 30 characters. Trim optional comment.
- Give date and time independent captioned targets on one row. Default to the live local time at save. Respect an explicit choice across refreshes. Date picker spans 1970 through today and preserves older imported dates. Changing one half keeps the other.
- Pin Save above tabs and the visible keyboard. Scroll all fields into reach. Reject invalid input with localized feedback. Lock during submission. Commit expense, tags and links together. On success clear the draft and keyboard, stay on Add and acknowledge. On failure keep every field for retry.

### History and edit

- Scroll/snap month selector through the current month. Query that local month only. Show All plus tags used in range. One selected tag filters both rows and totals. Keep it across months where available and clear it if absent, including after restore.
- Group newest first by local day with Today, Yesterday or a localized date. Show monthly and daily totals, category avatar, name, notes/tags, time and amount. Render long lists lazily. Preserve the route back to the top.
- Tap to edit using the shared form. Keep ID and creation instant, update modification time, replace links atomically and refresh both months if moved. Handle missing records explicitly. Preserve an archived category on an existing row.
- Swipe left to delete with Undo restoring the exact row and links. Also expose a visible, keyboard-accessible delete action in Edit with confirmation. Cancel and failed writes leave data intact.

### Statistics

- Independent month selector. Show total, change from the previous full calendar month, daily average, transaction count and distinct category count. Omit change for a zero prior total. Round absolute percent change to nearest integer, report unchanged when rounded to zero. Divide total by today's day number this month or days in a past month, truncating minor units.
- Six consecutive months ending at the chosen month, oldest first, including zeros. Default highlight on the last bar. Tapping a bar reveals its month and exact total without moving the reporting month. Reset selection and expanded category on month change. Give bars accessible names and values.
- Order category totals descending, with share and progress track. Expand one category at a time to see its operations newest first. Show an honest empty state and avoid division by zero.

### Settings and categories

- System language plus ru, en, de, es. Persist overrides across relaunch. Use the four ARB files for copy, substitutions and plurals. Translate new install, storage and update messages in all four languages. Replace native-only wording with accurate web behavior.
- One base currency, initially RUB. Support RUB ₽, USD $, EUR €, GBP £, KZT ₸, BYN Br, GEL ₾ and TRY ₺. Warn before relabeling existing amounts. Never convert stored values.
- Category manager shows usage and archived items last. Create and edit via bottom sheet with live row preview, trimmed nonempty name up to 40 characters, icon and color. Confirm archive, allow unarchive, retain IDs and historical attribution. Hide archived choices on Add.
- Include file export, restore, Drive, privacy, local storage and actual deployed version. Disable unavailable actions with a reason. No simulated accounts or sample rows in production.

## 4. Visual reference

In the web repository, use `reference/screenshots/` for the two sets of native captures, `reference/l10n/` for the original ARBs and `assets/fonts/` for the fonts and OFL licenses. The PNGs are regression references only. Build semantic controls in HTML. At phone widths preserve native proportions. Center a single phone-width column on larger screens. Use safe-area insets, dynamic viewport units and visual viewport measurements where needed. Keep pinch zoom, visible focus, VoiceOver labels, reduced motion and targets at least 44 px.

| Token | Value |
| --- | --- |
| Page / surface / elevated / inset | #FEF9F2 / #FFFFFF / #F2EDE7 / #F8F3EC |
| Accent / soft accent / heading dot | #425144 / #DDEBDD / #9BA696 |
| Ink / muted / border / track / danger | #1D1B18 / #5F645D / #E8E2DB / #E9E4DE / #A8443B |
| Spacing / page gutter | 4, 8, 12, 16, 20, 26 / 20 px |
| Radii | control 13, tile 14, card 17, hero 21, sheet top 28, pill 100 px |
| Type | Onest 400/500/600 for UI, JetBrains Mono 400/500/600 for money and eyebrows |
| Sizes | screen 22, sheet 20, input ≥16, row 14, secondary 12, eyebrow 10 with 1.1 px tracking |
| Shadows | card 0 1px 2px rgb(0 0 0 / 5%), hero 0 3px 12px rgb(29 27 24 / 4%) |

Use CSS custom properties and shared money, category, field, button, sheet, dialog, month wheel, tab and list components. Keep the warm page, green primary action, thin separators and small heading dot. Avoid extra panels. Use local outlined Material equivalents. Mix each category color 83% toward white for its plate.

| Built-in ID | Icon key | Color |
| --- | --- | --- |
| groceries | shopping | #4D6C54 |
| health | heart | #9A5566 |
| other | grid | #716A61 |
| cafe | restaurant | #9B6A42 |
| kids | child | #76628D |
| subscriptions | phone | #617A9C |
| transport | car | #487D79 |
| gifts | gift | #9A6D5D |

Also offer home, pets, book, fitness, travel, games, clothes and coffee icons, plus #4E728A, #A27B3D, #758C56 and #92677E. Preserve unknown keys and show a generic icon. Empty built-in names resolve by locale. Custom names win. Fall back to the raw ID for missing legacy categories.

## 5. Portable data contract

The native database is Drift schema 5. The public file schema is independent. Read versions 1 and 2, write 2. Use a single validator and restore transaction for Files and Drive. A minimal synthetic round-trip fixture follows.

```json
{
  "format": "spending-app-expenses",
  "schemaVersion": 2,
  "exportedAt": "2026-12-28T08:00:00.000Z",
  "currency": "RUB",
  "categories": [
    {"id":"cafe","name":"","icon":"restaurant","colorHex":"#9B6A42","archived":false}
  ],
  "tags": [{"id":"t1","name":"Lunch"}],
  "expenses": [{
    "id":"e1","amountKopecks":123456,"categoryId":"cafe","comment":"Lunch",
    "spentAt":"2026-12-27T10:15:00.000Z",
    "createdAt":"2026-12-27T10:16:00.000Z",
    "updatedAt":"2026-12-27T10:16:00.000Z",
    "tagIds":["t1"]
  }]
}
```

**Amounts.** One shared Money module. Parse digits as integer strings, remove ordinary and nonbreaking grouping spaces, allow one comma or period followed by one or two digits. Reject signs, exponent, extra decimals, zero and overflow. Accept 1 through 9007199254740991 inclusive in minor units. Use BigInt for arithmetic and aggregate values. Serialize individual amounts as exact JSON integer numbers. Validate numeric tokens before lossy coercion. Format 123456 as `1 234,56` plus a space and currency symbol. Edit as `1234.56` or whole units for exact multiples of 100.

**Time and identity.** Generate UUID v4 for new records. Treat imported IDs as opaque strings. Keep UTC instants with Z, including existing fractional precision. Reject invalid calendar values and local timestamps. Use device-local calendar boundaries [start, next start) for display, filtering and aggregation. Recompute on resume, midnight and timezone changes. Do not advance local days by a fixed millisecond duration.

**Validate before writing.** Limit UTF-8 JSON to 64 MiB (67,108,864 bytes) on import and export, including Drive. Check declared size and actual bytes. Reject malformed UTF-8, wrong format, unsupported versions, missing or unsupported currency and missing expenses array. Older inputs may omit exportedAt, categories, tags or tagIds. Validate present arrays in full. Reject duplicate IDs within each entity type. IDs must be nonblank strings up to 256 UTF-16 code units. Expense categoryId is nonblank up to 128. Require string comment and all three expense timestamps. Category name may be empty for localization, max 40. Require nonempty icon up to 60, #RRGGBB and boolean archived. Tag name must be nonblank up to 30. Each linked tag must exist in the file. Deduplicate identical links. Missing historical categories retain their IDs. Never default an invalid restore currency to RUB.

**Preview and commit.** Show source, date when available, incoming and current row counts, currency and consequences. Explicitly confirm a currency switch and destructive replacement. Cancel changes nothing. Recheck target revision and currency inside the transaction. If stale, reopen preview. Report added, skipped and replaced counts only after commit.

| Mode | Required behavior |
| --- | --- |
| Merge | Only same currency or zero local expenses. Insert missing metadata by ID. Keep local metadata on collisions. Skip existing expense IDs with all their links unchanged. Repeating an import adds zero duplicates. |
| Replace | Clear expenses and links. Replace categories or tags only when their arrays are present. Seed missing built-ins without overwriting imported definitions. Restore rows and links, then currency in the same transaction. Retain language. |
| Failure | Roll back everything on invalid data, quota error, interrupted transaction or write failure. Never silently clear the database. |

Export a consistent snapshot with sorted expenses oldest first, all categories including archived, all tags and each expense's tagIds. File/share via the system share sheet where supported, otherwise download. Provide an explicit file input for restore. CSV export header is `id,amountKopecks,categoryId,comment,spentAt,createdAt,updatedAt`. Quote embedded commas, quotes and line breaks with doubled internal quotes. Treat CSV as plain data and warn about spreadsheet formulas. JSON is the lossless format.

### Optional Google Drive

Create a web OAuth client for the final origin. Request only [drive.file](https://developers.google.com/workspace/drive/api/guides/api-specific-auth) with the [Google Identity Services token model](https://developers.google.com/identity/oauth2/web/guides/use-token-model). Initiate authorization on user action. Keep tokens in memory, handle expiry by reauthorization and clear on sign-out. No client secret in a static app. Load Google resources only when needed. Never cache tokens, API responses or backups in the service worker.

Use a visible Spending App folder and `spending-app-YYYY-MM-DD-HHmm.json`. Show connection state, upload, latest backup time, restore latest with confirmation, sign out, no backups, cancellation, offline and retry. Keep the five newest owned backups after a confirmed upload. Never prune on failure or touch unrelated files. Test web access to existing native backups with a disposable account before enabling rotation. Do not assume visibility across clients. If inaccessible, let the user download from Drive and restore via Files. Verify the login return path with Safari and the installed app on iPhone.

## 6. Proposed web implementation

These are starting choices for the new project. Keep the contracts above independent of framework.

- Vite, strict TypeScript, React, semantic DOM and CSS tokens. Dexie over IndexedDB for transactions and reactive queries. Workbox via vite-plugin-pwa for a versioned offline shell. Vitest for domain tests and Playwright for browser tests. Pin dependencies and commit a lockfile.
- `src/domain/` owns money, calendar, category catalog, tags, summary, backup validation and migration. `src/data/` owns database upgrades, transactions and snapshot export. `src/features/` contains add, history, statistics, settings, categories and backup flows. `src/ui/` owns controls and tokens. `src/i18n/` owns converted messages. `src/platform/` isolates installation, file sharing, persistence and Drive. Keep test captures out of the shipped bundle.
- Stores: expenses keyed by id with spentAt and [categoryId, spentAt] indexes, categories by id, tags by id with normalized-name index, links by [expenseId, tagId] with reverse index, settings by key. Use a sortable normalized UTC key for range scans. Version internal migrations separately from file schema. Notify other open contexts after writes and handle blocked upgrades. Never reset storage to fix an upgrade.
- Parse large snapshots off the main thread. Read only the visible month and necessary summary ranges. Bound batch sizes inside a single transaction. No network waits mid-transaction. On quota failure keep the draft, offer export and give a retry path. Check navigator.storage.persisted and request persist where available. Treat rejection as a normal result.
- Deploy to one stable dedicated HTTPS origin. Set manifest id, start_url, scope, standalone display, theme/background colors, 192 and 512 px icons, maskable and Apple touch icons. Cache local routes, hashed scripts, styles, icons, fonts and locales. Serve a cached shell for offline navigation. Mark ready only after the installed context can start offline. Never precache private data.
- Keep the last working shell if an update fails. Offer reload after a successful update only when drafts and writes are safe. Coordinate multiple tabs and database version changes. Test an upgrade from the previous release with existing expenses and no data loss. Changing the host or protocol needs explicit export/import.
- Use restrictive content security policy, render comments and names as text, avoid third-party analytics and remote fonts. Never include ledger data in URLs, logs, network requests or repository fixtures. Separate test and production origins. No user backups in Git.

## 7. Build order and evidence

| Stage | Demonstration required before moving on |
| --- | --- |
| 1. Installed vertical slice | Install on iPhone, enter a decimal purchase with keyboard visible, save once, kill and reopen offline, see it in History. Test a shell update with the row intact. |
| 2. Data portability | Validate the fixture and synthetic v1, round-trip a native v2 export both ways, test merge twice, currency conflict, cancellation and rollback. Compare IDs, exact money, timestamps, categories and links. |
| 3. Screen parity | Complete all four tabs, categories, tags, settings and file flows. Compare all 15 native states in both currencies. Test four locales, long amounts, small iPhone, Android Chrome, desktop keyboard and VoiceOver. |
| 4. Local beta | On the target iPhone verify Files import and export, standalone restart in airplane mode, recovery from an external copy, denied persistence, low storage and interrupted updates. Record evidence without personal data. |
| 5. Drive and handover | Verify OAuth, account changes, expired authorization, failed upload without pruning, rotation, latest restore and native file visibility. Migrate once using section 2 after local beta passes. |

### Regression checklist

- Run typecheck, lint, unit, integration, production build and browser tests in CI. Include Chromium and WebKit. Real iPhone testing covers keyboard, standalone persistence, sharing and OAuth.
- Exercise 0.01, 12,5, grouped input, the upper limit and one beyond it, invalid fractions, malformed timestamps, leap day, Berlin DST, December/January and a midnight resume. Check large sums with integer arithmetic.
- Test empty history, archived categories, disappearing tag filters, undo with links, a moved expense, zero prior month, zero-filled chart, repeated taps and a failed save. Test a 100,000-row synthetic file under the byte limit and reject an oversized file without mutation.
- Visual baseline uses English and 28 December 2026 local time. The seven December rows total 666150 minor units across five categories. Daily average is 23791. July through November totals are 412300, 526000, 351700, 743200 and 619000. Groceries in December totals 181050. Switch RUB to USD without changing these numbers. Compare layout and behavior, masking system chrome and live clocks.
- Capture names 01 through 01d cover Add and picker states, 02 through 02c History and Edit, 03 and 03b Statistics, 04 and 04b Settings and restore conflict, 05 through 07b category management. Repeat with the usd- prefix. Compare at 402 CSS px first, then test 320, 375 and 430 px and landscape.

### Native source map

The local Flutter checkout at revision `9247ab4` is the reference for ambiguities. Start with `lib/main.dart`, the screen files in `lib/`, `lib/ui/`, `lib/design/tokens.dart`, `lib/category_catalog.dart`, `lib/core/` and `lib/data/{app_database,expense_export,cloud_backup}.dart`. Port the behavioral expectations in `test/`. Reproduce the synthetic data and navigation in `integration_test/app_screens_test.dart`. The current repository contains reference material only until implementation begins.

Before a public deployment choose the permanent host and web OAuth client. Record the deployment URL, browser versions, device results and any remaining differences in the web repository. A private GitHub repository does not by itself restrict access to a deployed site.
