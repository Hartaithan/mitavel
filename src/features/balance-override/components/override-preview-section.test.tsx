import { OverridePreviewSection } from "@/features/balance-override/components/override-preview-section";
import type { ApproximateSimulatedBalanceResult } from "@/features/balance-override/models/override-balance";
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
});
