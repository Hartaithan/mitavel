# Mitavel - Code Style Examples

Reference examples for non-trivial code structure decisions in Mitavel. Open only the section relevant to the current task.

## Decomposition & Ownership {#decomposition}

Splitting code must remove complexity, not relocate it. Before extracting a helper or component, check:

1. Which decision is now made in one place?
2. What data no longer needs to be assembled or passed?
3. What became simpler at the call site?

A shorter parent component with a giant `build*Presentation` helper fails this test.

### Before: one presentation builder for everything

```tsx
interface CashFlowRowPresentation {
  readonly title: string;
  readonly amountText: string;
  readonly amountColorClass: string;
  readonly accountText: string;
  readonly scheduleText: string;
}

const buildCashFlowRowPresentation = (
  i18n: I18n,
  rule: CashFlowRule,
  accountName: string,
): CashFlowRowPresentation => {
  // mixes header, amount color, account line, and schedule formatting in one bag
  return {
    title: formatCashFlowDisplayName(i18n, rule),
    amountText: i18n.formatters.money(rule.amount, rule.currency),
    amountColorClass:
      rule.direction === "contribution" ? "text-positive" : "text-negative",
    accountText: accountName,
    scheduleText: formatSchedule(i18n, rule),
  };
};
```

### After: each subcomponent owns what only it renders

```tsx
interface CashFlowRowHeaderProps {
  readonly rule: CashFlowRule;
}

const CashFlowRowHeader = ({ rule }: CashFlowRowHeaderProps) => {
  const i18n = useI18n();
  const isContribution = rule.direction === "contribution";
  return (
    <View className="flex-row items-center justify-between gap-2">
      <Text className="font-medium">
        {formatCashFlowDisplayName(i18n, rule)}
      </Text>
      <Text className={isContribution ? "text-positive" : "text-negative"}>
        {i18n.formatters.money(rule.amount, rule.currency)}
      </Text>
    </View>
  );
};
```

Changing the amount label or color no longer touches a shared presentation interface or parent wiring. Keep shared calculations at the nearest common owner and keep complex domain math outside JSX.

## Props & Contracts {#props-and-contracts}

### Avoid artificial prop-bag wrappers

Do not pack unrelated fields into a fresh object just to reduce prop count. Pass the direct fields needed by the child, or pass an existing domain entity (`instrument`, `row`) when it is the natural boundary.

```tsx
// before: fresh wrapper object hides what the list actually needs
<InstrumentsList
  query={{
    data: instrumentsQuery.data,
    isError: instrumentsQuery.isError || filterCountsQuery.isError,
    isFetching: instrumentsQuery.isFetching,
  }}
/>

// after: direct, visible contract at the call site
<InstrumentsList
  data={instrumentsQuery.data}
  isError={instrumentsQuery.isError || filterCountsQuery.isError}
  isFetching={instrumentsQuery.isFetching}
/>
```

### Eliminate impossible state combinations

When flags represent mutually exclusive modes, use one discriminated union with `kind` instead of parallel booleans. Keep truly independent flags separate.

```ts
// before: both booleans can accidentally be true
interface EditorModeFlags {
  readonly isCreating: boolean;
  readonly isEditing: boolean;
  readonly editingId?: InstrumentId;
}

// after: invalid combinations are unrepresentable
interface CreateMode {
  readonly kind: "create";
}

interface EditMode {
  readonly kind: "edit";
  readonly instrumentId: InstrumentId;
}

type EditorMode = CreateMode | EditMode;
```

### Keep business decisions at the UI boundary

Decide action availability once and return a named reason when needed, rather than repeating near-identical checks across disabled state, tooltip, and label.

```ts
interface ActionAllowed {
  readonly kind: "allowed";
}

interface ActionBlocked {
  readonly kind: "blocked";
  readonly reason: "archived" | "read_only";
}

type DeleteAvailability = ActionAllowed | ActionBlocked;
```

Check real callers before adding a new prop or export. If every caller passes the same value, keep the default inside the component; if an export has no external consumer, keep it private. Standard styling extension props (such as `className` on reusable UI or layout components) are exempt from this check.

### Use `PropsWithChildren` and `children` for a single JSX slot

Prefer `PropsWithChildren` (or `interface MyProps extends PropsWithChildren`) over manually typing `readonly children?: ReactNode`, and compose a single trigger or body slot through `children` instead of a named JSX prop (`trigger={...}`).

```tsx
interface RevertDraftConfirmDialogProps extends PropsWithChildren {
  readonly onConfirm: () => void;
}

<RevertDraftConfirmDialog onConfirm={handleConfirmRevert}>
  <Button variant="secondary">...</Button>
</RevertDraftConfirmDialog>;
```

## State, Effects & Render Cost {#state-and-render-cost}

- Store only independent user input, real measurements, or external signals in state. Derive computed flags from source values.
- Prefer uncontrolled `<AlertDialog>` + `<AlertDialogTrigger asChild>` over local `useState` for stateless confirmation dialogs triggered by a single control.
- Guard early `return null` before extra store or i18n subscriptions (`useT`, action selectors) by splitting a thin outer wrapper when a component is frequently hidden or rendered per row.
- Prefer flex layout, tokens, and `useViewportLayout` over `onLayout` + `setState`.
- Reserve `useEffect` for synchronizing with external systems; tie form/modal resets to mount-per-session keys.
- In Zustand, subscribe with primitive selectors or `useShallow` - never return a fresh object literal directly from a selector.
- Avoid repeated `find` or repeated parsing inside a row render; build a lookup `Map` once when doing multiple lookups, but do not build a map for a single linear scan.
- Keep readable multi-stage pipelines when merging passes would hurt clarity. For example, pre-computing localized sort keys once per item before `sort` avoids recomputing translations on every comparator call:

```ts
// compute localized label once per rule, then sort by precomputed keys
const keyed = rules.map((rule) => ({
  rule,
  scheduleRank: getScheduleKindRank(rule),
  directionRank: getDirectionRank(rule),
  label: formatCashFlowDisplayName(i18n, rule),
}));
keyed.sort((left, right) => {
  const scheduleDiff = left.scheduleRank - right.scheduleRank;
  if (scheduleDiff !== 0) return scheduleDiff;
  const directionDiff = left.directionRank - right.directionRank;
  if (directionDiff !== 0) return directionDiff;
  return i18n.formatters.compareText(left.label, right.label);
});
return keyed.map((entry) => entry.rule);
```

## Conditions & Branching {#conditions}

- Simple two-way value choice: keep a single-line ternary.
- Multi-branch logic with different calculations: extract a small helper with early returns (`formatInstrumentMaturityDetailLabel` in `src/features/portfolio/utils/instrument-labels.ts`).
- Key-to-value mapping: use a typed lookup table so TypeScript flags missing cases when a new variant is added.

```ts
// before: nested ternary in JSX or helper
const badgeVariant =
  status === "active"
    ? "positive"
    : status === "matured"
      ? "neutral"
      : "warning";

// after: exhaustive typed lookup table
const STATUS_BADGE_VARIANT: Readonly<Record<InstrumentStatus, BadgeVariant>> = {
  active: "positive",
  matured: "neutral",
  pending: "warning",
};
```

```ts
// multi-branch logic with early returns
const formatMaturityDetail = (
  i18n: I18n,
  instrument: ProjectionInstrument,
  byId: ReadonlyMap<InstrumentId, ProjectionInstrument>,
): string | undefined => {
  if (instrument.kind !== "term_deposit") return undefined;
  const action = instrument.maturityAction;
  if (action === undefined || action.kind === "withdraw") return undefined;
  if (action.kind === "transfer") {
    return formatTransferMaturityLabel(i18n, action, byId);
  }
  return formatRolloverMaturityLabel(i18n, action, instrument.currency, byId);
};
```

## Styling, Containers & Tailwind {#styling}

### Sharing styles by what actually repeats

1. **Single element**: inline `className` or `cn("...", active && "...")`.
2. **Repeated visual node**: extract a small component with a narrow API that renders the existing `View` (no extra wrapper node).
3. **Shared layout across different components**: keep one module-local `cn(...)` string and pass it directly to the target fields.
4. **Variants**: use a typed lookup table for simple 1-key maps, or `cva` (see `src/ui/banner.tsx`) when there are base classes, defaults, or combinations.
5. **Shared design role**: check `design/tokens.css` and `src/global.css` before inventing ad-hoc classes.

```tsx
const FormRow = ({ children }: PropsWithChildren) => (
  <View className="gap-3 md:flex-row md:items-start">{children}</View>
);

const formColumn = cn("md:min-w-0 md:flex-1");

<FormRow>
  <ReplenishableSwitchField className={formColumn} />
  <PartialWithdrawalSwitchField className={formColumn} />
</FormRow>;
```

### Containers, tokens, and single-source thresholds

- Every `View` must have a concrete role (layout, scroll, gesture, accessibility, focus, or hit target). Move classes to an existing node or use `asChild` when safe.
- Prefer canonical Tailwind scale classes over arbitrary values when equivalent (`p-px` over `p-[1px]`, `w-4.5` over `w-[18px]`, `lg:w-75` over `lg:w-[300px]`, `z-60` over `z-[60]`). Keep arbitrary values only when no canonical equivalent exists (for example `max-h-[88dvh]` or `data-[state=open]` selectors).
- Keep responsive thresholds synchronized across `src/constants/breakpoints.ts`, `src/hooks/use-viewport-layout.ts`, and their tests (`breakpoints.test.ts`, `use-viewport-layout.test.ts`); consumers should read semantic flags (`isCompact`, `isWideDesktop`) instead of duplicating raw widths.
