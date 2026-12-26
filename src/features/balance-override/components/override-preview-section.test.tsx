import { OverridePreviewSection } from "@/features/balance-override/components/override-preview-section";
import type { ApproximateSimulatedBalanceResult } from "@/features/balance-override/models/override-balance";
import { formatInstrumentDisplayName } from "@/features/portfolio/utils/instrument-labels";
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
    const enI18n = getI18n("en");
    const firstUnnamedDeposit = createTermDeposit({ id: "dep-unnamed-1" });
    const secondUnnamedDeposit = createTermDeposit({ id: "dep-unnamed-2" });
    const expectedLabel = formatInstrumentDisplayName(
      enI18n,
      firstUnnamedDeposit,
    );

    await renderApproximatePreview({
      kind: "approximate",
      balance: 50_000,
      excludedSources: [firstUnnamedDeposit, secondUnnamedDeposit],
    });

    expect(
      screen.getByText(
        enI18n.t("portfolio.override.approximateWarning", {
          sources: expectedLabel,
        }),
      ),
    ).toBeTruthy();
    expect(
      screen.queryByText(
        enI18n.t("portfolio.override.approximateWarning", {
          sources: `${expectedLabel}, ${expectedLabel}`,
        }),
      ),
    ).toBeNull();
  });

  it("preserves encounter order while deduplicating mixed named and unnamed excluded instruments", async () => {
    const enI18n = getI18n("en");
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

    const expectedSources = [
      formatInstrumentDisplayName(enI18n, unnamedDepositFirst),
      "Bank B Deposit",
      formatInstrumentDisplayName(enI18n, unnamedSavings),
    ].join(", ");

    expect(
      screen.getByText(
        enI18n.t("portfolio.override.approximateWarning", {
          sources: expectedSources,
        }),
      ),
    ).toBeTruthy();
  });

  it("updates rendered excluded source names when locale switches to Russian", async () => {
    const enI18n = getI18n("en");
    const ruI18n = getI18n("ru");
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
        enI18n.t("portfolio.override.approximateWarning", {
          sources: [
            formatInstrumentDisplayName(enI18n, namedDeposit),
            formatInstrumentDisplayName(enI18n, unnamedDeposit),
            formatInstrumentDisplayName(enI18n, unnamedSavings),
          ].join(", "),
        }),
      ),
    ).toBeTruthy();

    await act(() => {
      useSettingsStore.getState().setLocale("ru");
    });

    expect(
      screen.getByText(
        ruI18n.t("portfolio.override.approximateWarning", {
          sources: [
            formatInstrumentDisplayName(ruI18n, namedDeposit),
            formatInstrumentDisplayName(ruI18n, unnamedDeposit),
            formatInstrumentDisplayName(ruI18n, unnamedSavings),
          ].join(", "),
        }),
      ),
    ).toBeTruthy();
  });
});
