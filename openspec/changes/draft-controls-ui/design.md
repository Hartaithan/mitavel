# Design

## Context

See `proposal.md` for motivation and scope.

Current state in the codebase:

- `src/store/portfolio.ts` already persists `savedBaseline` and `workingDraft` synchronously with debounced draft writes and immediate `flushPersistence()` on `saveDraftAsBaseline` and `revertDraftToBaseline`.
- `src/store/utils/snapshot-equality.ts` precomputes `isDirty` and `draftStatusById` (`Record<InstrumentId, InstrumentDraftStatus>`) synchronously on write, exposed via `useIsPortfolioDirty`, `useInstrumentDraftStatus`, and `useDraftActions` in `src/hooks/use-portfolio.ts`. However, `cashFlowRules` do not yet have a precomputed `cashFlowDraftStatusById` map.
- `src/features/app-shell/components/screen-container.tsx` renders all four primary routes (`Overview`, `Portfolio`, `Maturities`, `Settings`) with `standalone = false` and `+not-found.tsx` with `standalone = true`, and already exposes a `banner` slot directly below the screen title header.
- `src/features/portfolio/components/instrument-card.tsx` and `src/features/portfolio/components/cash-flow-row.tsx` already contain initial warning-highlight container classes behind unused optional `draftStatus` props, but neither subscribes to store draft status nor renders `New` / `Edited` badges.
- `src/ui/banner.tsx`, `src/ui/badge.tsx`, `src/ui/alert-dialog.tsx` (`alert-dialog.web.tsx`), and `src/ui/toast.tsx` (`toast.web.tsx`) provide the exact platform-adaptive primitives needed.

Design references:

- `design/DESIGN.md` (Section 2 warning & `chip-active` tokens, Section 4 Russian 20-30% string expansion budget, Section 5 44-unit compact touch targets, Section 6 `AlertTriangle` / `RotateCcw` / `Save` icons, Section 7 working-draft bar and item-level `Edited` / `New` indicators).
- `design/mockups/shared/kit.js` (`renderWorkingDraftBar`), `design/mockups/portfolio/index.html` (instrument card and cash-flow row draft badges/highlights), and `design/mockups/maturities/index.html` (future maturity row draft indicator pattern).

## Goals / Non-Goals

**Goals:**

- Provide a single-source global `WorkingDraftBar` automatically visible on all primary screens whenever `isDirty` is `true` (including across app restarts), without duplicating banner wiring in route files.
- Protect irreversible draft discard with a platform-adaptive `AlertDialog` confirmation before invoking `revertDraftToBaseline`, while keeping `Save baseline` one-click with immediate persistence flush and toast feedback.
- Extend write-time precomputation to `cashFlowDraftStatusById` using shared generic comparison logic with zero deep equality inside React selectors and zero unnecessary re-renders for unmodified rows.
- Wire `New` / `Edited` badges and warning highlights into `Portfolio` (`InstrumentCard` and `CashFlowRow`) via a shared `DraftStatusBadge` component ready for `maturity-planning-ui` and `projection-dashboard`.
- Maintain strict `en`/`ru` localization, mobile + desktop responsive layouts, and accessibility invariants.

**Non-Goals:**

- Modifying `src/features/projection-engine/` or `src/database/` (saving baseline preserves `simHash` and triggers no simulation rerun; reverting restores `workingDraft` and naturally triggers `ProjectionCoordinator` when `simHash` changes).
- Implementing the full `Maturities`, `Overview`, or `Settings` screens (they inherit the global `WorkingDraftBar` automatically via `ScreenContainer`).
- Adding undo/redo stacks or field-level diff modals.

## Decisions

### 1. Shared Write-Time Collection Analyzer for `draftStatusById` and `cashFlowDraftStatusById`

- **Decision**: Introduce `DraftItemStatus = "unchanged" | "new" | "edited"` in `src/store/models/portfolio.ts` (aliasing `InstrumentDraftStatus = DraftItemStatus` for backward compatibility, adding `CashFlowDraftStatusMap = Readonly<Record<CashFlowRuleId, DraftItemStatus>>`, and adding `cashFlowDraftStatusById` to `PortfolioState`). Refactor `analyzeInstruments` in `src/store/utils/snapshot-equality.ts` into a single generic `analyzeCollectionById<T extends Identifiable>(workingItems, baselineItems)` used for both `instruments` and `cashFlowRules`.
- **Full vs incremental recomputation**: Hydration (`createPortfolioStore`) and full-state commits (`commitPersistedData`, used by `saveDraftAsBaseline`, `revertDraftToBaseline`, `replacePortfolio`, and `resetPortfolio`) always execute a full `computeDraftDirtyState(workingDraft, savedBaseline)` over both collections. Only single-step draft edits inside `updateWorkingDraft` use `resolveUpdatedDirtyState`, which re-analyzes `instruments` only when `workingDraft.instruments !== state.workingDraft.instruments` and `cashFlowRules` only when `workingDraft.cashFlowRules !== state.workingDraft.cashFlowRules`, preserving unchanged map references on unrelated edits (such as `setHorizonMonths`).
- **Selector**: Expose `useCashFlowDraftStatus(ruleId: CashFlowRuleId): DraftItemStatus` in `src/hooks/use-portfolio.ts` mirroring `useInstrumentDraftStatus`. Remove the duplicate local `CashFlowDraftStatus` type from `src/features/portfolio/models/portfolio.ts`.
- **Alternatives considered**:
  - _Computing cash-flow draft status in a React hook / `useMemo` in `CashFlowsSection`_: Rejected because it violates the CQRS/write-time precomputation architecture (`portfolio-store-and-draft-state` spec) and repeats deep equality on renders.
  - _Combining instruments and cash-flow rules into one shared `draftStatusById` map_: Rejected because instrument IDs and cash-flow rule IDs live in separate namespaces; separate maps prevent any ID collision and preserve the existing `draftStatusById` contract without breaking callers or tests.

### 2. Feature Slice `src/features/draft-controls/`

Organize draft UI in a dedicated feature slice following `AGENTS.md` and `docs/code-style.md`:

- `src/features/draft-controls/components/working-draft-bar.tsx`:
  - Subscribes only to `useIsPortfolioDirty()` at the outer boundary (returning `null` when `!isDirty` so clean screens pay zero layout or extra subscription cost), delegating the dirty bar content to an internal component using `useDraftActions()` and `useT()`.
  - Maps `design/mockups/shared/kit.js` (`renderWorkingDraftBar`) onto Uniwind + RNR `Banner` subcomponents:
    - Root: `Banner` (`variant="warning"`, `role="status"`, `className="flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between"`).
    - Leading status group: `BannerIcon` (`AlertTriangle` via warning tone) + `BannerContent` with `BannerTitle` (`draft.unsavedChanges`) and `BannerDescription` (`draft.liveProjectionActive`).
    - Trailing action group (`BannerAction` with `flex-wrap items-stretch self-stretch sm:self-center`):
      - `Revert` button wrapped in `RevertDraftConfirmDialog`'s `AlertDialogTrigger asChild`: `Button` (`variant="secondary"`, `h-auto min-h-11 flex-1 sm:h-auto sm:flex-none lg:min-h-9`, `RotateCcw` icon).
      - `Save baseline` button: `Button` (`bg-chip-active web:hover:bg-foreground active:opacity-90`, `h-auto min-h-11 flex-1 sm:h-auto sm:flex-none lg:min-h-9`, `Save` icon with `text-chip-active-foreground`) -> invokes `saveDraftAsBaseline()` and emits `toast.error(t("draft.toast.storageUnavailable"))` if `usePortfolioStore.getState().storageUnavailable` is `true`, otherwise `toast.success(t("draft.toast.saved"))`.
  - Uses an uncontrolled `RevertDraftConfirmDialog` triggered directly by `AlertDialogTrigger asChild` (content mounts only while open inside `AlertDialogContent`).
- `src/features/draft-controls/components/revert-draft-confirm-dialog.tsx`:
  - Uses `AlertDialog` (`src/ui/alert-dialog.tsx` / `alert-dialog.web.tsx`) with localized title (`draft.revertDialog.title`), description (`draft.revertDialog.description`), `Cancel` button (`common.cancel`), and destructive confirm button (`draft.revertDialog.confirm`, `variant="destructive"`).
  - On confirm: calls `onConfirm()` (`revertDraftToBaseline()`, closes dialog, and emits `toast.error(t("draft.toast.storageUnavailable"))` if `usePortfolioStore.getState().storageUnavailable` is `true`, otherwise `toast.success(t("draft.toast.reverted"))`).
  - Inherits platform-adaptive centered dialog (Web `>= 768px`) / bottom sheet (Web `< 768px` & Native), `Escape` / backdrop / Android hardware Back dismissal without mutating `workingDraft`.
- `src/features/draft-controls/components/draft-status-badge.tsx`:
  - Accepts discriminated entity props (`kind: "instrument", id: InstrumentId` or `kind: "cash_flow", id: CashFlowRuleId`) and optional `className`, subscribing via `useDraftItemStatus(kind, id)` (backed by an exhaustive `Record<DraftEntityKind, DraftStatusMapKey>` lookup in `src/hooks/use-portfolio.ts`).
  - Uses an exhaustive typed lookup `DRAFT_BADGE_KEYS: Readonly<Record<Exclude<DraftItemStatus, "unchanged">, TranslationKey>>` (`new` -> `"draft.badges.new"`, `edited` -> `"draft.badges.edited"`).
  - Returns `null` for `"unchanged"`; otherwise renders `<Badge variant="warning" className={className}>` with localized text.

### 3. Global Integration in `ScreenContainer`

- **Decision**: Render `{!standalone && <WorkingDraftBar className="mb-5 lg:mb-6" />}` inside `ScreenContent` (`src/features/app-shell/components/screen-container.tsx`) directly below the screen title header and above `{banner && <View className="mb-6">{banner}</View>}`.
- **Why**:
  - Guarantees all four primary destinations (`Overview`, `Portfolio`, `Maturities`, `Settings`) automatically show the global working-draft bar in the exact same position without modifying route files or duplicating chrome.
  - Because `WorkingDraftBar` returns `null` when `!isDirty`, passing `className="mb-5 lg:mb-6"` directly to `WorkingDraftBar` avoids leaving an empty wrapper `View` or extra vertical spacing when the draft is clean.
  - Preserves `standalone={true}` exclusion on `+not-found.tsx` and keeps the `banner` prop available for screen-specific notices.
- **Alternatives considered**:
  - _Mounting `WorkingDraftBar` in `ResponsiveTabsShell` outside `ScreenContainer`_: Rejected because it would sit above the screen title header instead of directly below it (violating `design/DESIGN.md` Section 7 and `openspec/specs/app-shell/spec.md`) and would need separate width/padding alignment.
  - _Passing `banner={<WorkingDraftBar />}` in each screen_: Rejected as repetitive and brittle when screens add their own banners.

### 4. Direct Row-Level Subscriptions in `Portfolio`

- **Decision**:
  - In `InstrumentCard` (`src/features/portfolio/components/instrument-card.tsx`), subscribe via `useInstrumentDraftStatus(instrument.id)` for the container highlight, and render `<DraftStatusBadge kind="instrument" id={instrument.id} />` inside `CardIdentitySection` (`src/features/portfolio/components/instrument-card-sections.tsx`) at the end of the title badge row (after `Withdraw at maturity`, matching `design/mockups/portfolio/index.html`) without prop-drilling `draftStatus`. Remove the unused optional `draftStatus` prop from `InstrumentCardProps`.
  - In `CashFlowRow` (`src/features/portfolio/components/cash-flow-row.tsx`), subscribe via `useCashFlowDraftStatus(rule.id)` for the container highlight, and render `<DraftStatusBadge kind="cash_flow" id={rule.id} />` inside `CashFlowRowHeader` next to the rule title (matching `design/mockups/portfolio/index.html`) without prop-drilling `draftStatus`. Keep `isDraftHighlighted = draftStatus !== "unchanged" && targetIssue === null` so target warnings stay visually dominant ahead of draft highlight container styles. Remove the unused optional `draftStatus` prop from `CashFlowRowProps`.
- **Why**:
  - Subscribing at the row level with an `O(1)` primitive selector ensures editing one instrument or rule does not force `InstrumentsList` or `CashFlowsSection` to pass draft maps through intermediate props or re-render unaffected sibling rows.
  - Follows `docs/code-style.md#decomposition` and `#props-and-contracts` (no redundant pass-through props).

### 5. Localization & Copy Structure

Extend `draft` in `src/i18n/locales/en.ts` and `src/i18n/locales/ru.ts` (keeping existing `unsavedChanges`, `saveBaseline`, `revert` keys intact):

- `draft.liveProjectionActive`: `"Live projection active"` / `"Живой прогноз активен"`
- `draft.badges.new`: `"New"` / `"Новый"`
- `draft.badges.edited`: `"Edited"` / `"Изменен"`
- `draft.revertDialog.title`: `"Revert draft changes?"` / `"Сбросить изменения черновика?"`
- `draft.revertDialog.description`: `"All unsaved edits to instruments, cash-flow rules, and forecast settings will be discarded and restored to the last saved baseline."` / `"Все несохраненные правки инструментов, правил денежных потоков и параметров прогноза будут отменены и возвращены к последней сохраненной базе."`
- `draft.revertDialog.confirm`: `"Revert changes"` / `"Сбросить изменения"`
- `draft.toast.saved`: `"Baseline saved"` / `"База сохранена"`
- `draft.toast.reverted`: `"Draft reverted to saved baseline"` / `"Черновик сброшен к сохраненной базе"`
- `draft.toast.storageUnavailable`: `"Applied in memory, but device storage is unavailable"` / `"Применено в памяти, но хранилище устройства недоступно"`

## Risks / Trade-offs

- **Deleted instruments or rules have no row-level badge** -> `DraftItemStatus` covers `"unchanged" | "new" | "edited"` on present items; deletions are surfaced via the global `WorkingDraftBar` (`isDirty: true`) without adding ghost/tombstone rows in MVP.

- **Existing `app-shell.test.tsx` mocks `lucide-react-native` with an explicit icon allowlist** -> `WorkingDraftBar` imports `AlertTriangle`, `RotateCcw`, `Save`, and `ScreenContainer` renders `WorkingDraftBar`, so `app-shell.test.tsx` needs those icon mocks (or a shared mock) and clean store state in `beforeEach` so existing shell tests remain deterministic and can also assert draft bar visibility.
- **Russian label length in compact `WorkingDraftBar` action row** -> `"Сбросить"` + `"Сохранить базу"` are ~25% wider than English; use `flex-wrap` on the action group and `min-h-11` touch targets on `< 1024px` so buttons wrap cleanly rather than clipping or shrinking below 44px.
- **Reverting while a Portfolio modal or filter is active** -> `WorkingDraftBar` sits on the screen behind open modals (so users cannot click it while a modal is open). When reverting on a filtered Portfolio view, `InstrumentsSection` preserves its `filter` and `searchQuery` state and refreshes rows from the read model automatically.
