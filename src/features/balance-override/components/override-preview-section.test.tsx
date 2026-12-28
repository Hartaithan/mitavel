import { OverridePreviewSection } from "@/features/balance-override/components/override-preview-section";
import type { ApproximateSimulatedBalanceResult } from "@/features/balance-override/models/override-balance";
import { getI18n } from "@/i18n/i18n";
import { useSettingsStore } from "@/store/settings";
import { act, render, screen } from "@testing-library/react-native";
import {
  createSavingsAccount,
  createTermDeposit,
} from "../../../../tests/fixtures/instruments";

jest.mock("@rn-primitives/slot", () =>
  jest
    .requireActual<typeof import("../../../../tests/mocks/rn-primitives")>(
      "../../../../tests/mocks/rn-primitives",
    )
    .createSlotMock(),
);

jest.mock("uniwind", () =>
  jest
    .requireActual<typeof import("../../../../tests/mocks/uniwind")>(
      "../../../../tests/mocks/uniwind",
    )
    .createUniwindMock(),
);

jest.mock("lucide-react-native", () => ({
  AlertCircle: () => null,
  AlertTriangle: () => null,
  CheckCircle2: () => null,
  Info: () => null,
}));

const renderApproximatePreview = (
  simulatedResult: ApproximateSimulatedBalanceResult,
) =>
  render(
    <OverridePreviewSection
      simulatedResult={simulatedResult}
      anchorDate="2026-11-01"
      currentBalanceAnchorDate="2026-10-01"
      currency="RUB"
      actualBalanceInput=""
    />,
  );

describe("OverridePreviewSection", () => {
  it("deduplicates identical localized labels for two unnamed excluded instruments of the same kind", async () => {
    const firstUnnamedDeposit = createTermDeposit({ id: "dep-unnamed-1" });
    const secondUnnamedDeposit = createTermDeposit({ id: "dep-unnamed-2" });

    await renderApproximatePreview({
      kind: "approximate",
      balance: 50_000,
      excludedSources: [firstUnnamedDeposit, secondUnnamedDeposit],
    });

    expect(
      screen.getByText(
        "Approximate balance: excluded incoming sources anchored after this date (Unnamed Term Deposit).",
      ),
    ).toBeTruthy();
    expect(
      screen.queryByText(
        "Approximate balance: excluded incoming sources anchored after this date (Unnamed Term Deposit, Unnamed Term Deposit).",
      ),
    ).toBeNull();
  });

  it("preserves encounter order while deduplicating mixed named and unnamed excluded instruments", async () => {
    const unnamedDepositFirst = createTermDeposit({ id: "dep-unnamed-a" });
    const namedDeposit = createTermDeposit({
      id: "dep-named",
      name: "Bank B Deposit",
    });
    const unnamedDepositSecond = createTermDeposit({ id: "dep-unnamed-b" });
    const unnamedSavings = createSavingsAccount({ id: "sav-unnamed" });
    const duplicateNamedDeposit = createTermDeposit({
      id: "dep-named-dup",
      name: "Bank B Deposit",
    });

    await renderApproximatePreview({
      kind: "approximate",
      balance: 50_000,
      excludedSources: [
        unnamedDepositFirst,
        namedDeposit,
        unnamedDepositSecond,
        unnamedSavings,
        duplicateNamedDeposit,
      ],
    });

    expect(
      screen.getByText(
        "Approximate balance: excluded incoming sources anchored after this date (Unnamed Term Deposit, Bank B Deposit, Unnamed Savings Account).",
      ),
    ).toBeTruthy();
  });

  it("updates rendered excluded source names when locale switches to Russian", async () => {
    const namedDeposit = createTermDeposit({
      id: "dep-named",
      name: "Bank B Deposit",
    });
    const unnamedDeposit = createTermDeposit({ id: "dep-unnamed" });
    const unnamedSavings = createSavingsAccount({ id: "sav-unnamed" });

    const simulatedResult: ApproximateSimulatedBalanceResult = {
      kind: "approximate",
      balance: 50_000,
      excludedSources: [namedDeposit, unnamedDeposit, unnamedSavings],
    };

    await renderApproximatePreview(simulatedResult);

    expect(
      screen.getByText(
        "Approximate balance: excluded incoming sources anchored after this date (Bank B Deposit, Unnamed Term Deposit, Unnamed Savings Account).",
      ),
    ).toBeTruthy();

    await act(() => {
      useSettingsStore.getState().setLocale("ru");
    });

    expect(
      screen.getByText(
        "Приблизительный расчет: исключены входящие источники с более поздней датой фиксации (Bank B Deposit, Вклад без названия, Накопительный счет без названия).",
      ),
    ).toBeTruthy();
  });

  it("renders signed positive, zero, and negative differences and pending state for invalid input", async () => {
    const exactResult = { kind: "exact" as const, balance: 100_000 };

    const { rerender } = await render(
      <OverridePreviewSection
        simulatedResult={exactResult}
        anchorDate="2026-10-01"
        currentBalanceAnchorDate="2026-10-01"
        currency="RUB"
        actualBalanceInput="102500"
      />,
    );

    const enFormatters = getI18n("en").formatters;
    expect(screen.getByText("Difference")).toBeTruthy();
    expect(
      screen.getByText(
        enFormatters.formatCurrency(2_500, "RUB", { signed: true }),
      ),
    ).toBeTruthy();

    await rerender(
      <OverridePreviewSection
        simulatedResult={exactResult}
        anchorDate="2026-10-01"
        currentBalanceAnchorDate="2026-10-01"
        currency="RUB"
        actualBalanceInput="100000"
      />,
    );
    expect(
      screen.getByText(enFormatters.formatCurrency(0, "RUB", { signed: true })),
    ).toBeTruthy();

    await rerender(
      <OverridePreviewSection
        simulatedResult={exactResult}
        anchorDate="2026-10-01"
        currentBalanceAnchorDate="2026-10-01"
        currency="RUB"
        actualBalanceInput="95000"
      />,
    );
    expect(
      screen.getByText(
        enFormatters.formatCurrency(-5_000, "RUB", { signed: true }),
      ),
    ).toBeTruthy();

    await rerender(
      <OverridePreviewSection
        simulatedResult={exactResult}
        anchorDate="2026-10-01"
        currentBalanceAnchorDate="2026-10-01"
        currency="RUB"
        actualBalanceInput="-10"
      />,
    );
    expect(screen.getByText("Enter balance")).toBeTruthy();
    expect(screen.getByText("Pending")).toBeTruthy();
  });

  it("places approximate warning above comparison rows", async () => {
    const excluded = createTermDeposit({
      id: "dep-excluded",
      name: "Future Source",
    });

    const view = await renderApproximatePreview({
      kind: "approximate",
      balance: 50_000,
      excludedSources: [excluded],
    });

    const serialized = JSON.stringify(view.toJSON());
    const warningIdx = serialized.indexOf("Approximate balance:");
    const calculatedIdx = serialized.indexOf("Calculated on");
    expect(warningIdx).toBeGreaterThan(-1);
    expect(calculatedIdx).toBeGreaterThan(warningIdx);
  });

  it("suppresses difference row and shows unavailable notice before anchor date", async () => {
    await render(
      <OverridePreviewSection
        simulatedResult={{ kind: "unavailable_before_anchor" }}
        anchorDate="2026-09-15"
        currentBalanceAnchorDate="2026-10-01"
        currency="RUB"
        actualBalanceInput="80000"
      />,
    );

    expect(
      screen.getByText(
        "No simulated balance is available prior to the current anchor date (Oct 1, 2026). You can still apply the override.",
      ),
    ).toBeTruthy();
    expect(screen.getByText("Unavailable")).toBeTruthy();
    expect(screen.queryByText("Difference")).toBeNull();
  });
});
