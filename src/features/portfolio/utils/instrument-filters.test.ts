import type { SearchableInstrumentItem } from "@/features/portfolio/models/portfolio";
import {
  filterAndSearchInstruments,
  getInstrumentFilterCounts,
  sortInstrumentsByLifecycle,
} from "@/features/portfolio/utils/instrument-filters";
import type { ProjectionInstrument } from "@/features/projection-engine/models/instrument";
import {
  CANONICAL_ANCHOR_DATE,
  createCanonicalPortfolioInstruments,
} from "../../../../tests/fixtures/canonical-portfolio";
import {
  createSavingsAccount,
  createTermDeposit,
} from "../../../../tests/fixtures/instruments";

const toEnItem = (
  instrument: ProjectionInstrument,
): SearchableInstrumentItem => ({
  instrument,
  displayName: instrument.name ?? instrument.id,
  typeLabel:
    instrument.startDate > CANONICAL_ANCHOR_DATE
      ? "Planned"
      : instrument.kind === "term_deposit"
        ? "Term Deposit"
        : "Savings",
  routingLabel:
    instrument.interestRouting.kind === "capitalize"
      ? "Capitalizes"
      : instrument.interestRouting.kind === "transfer"
        ? `Transfers to ${instrument.interestRouting.targetInstrumentId}`
        : "Withdraws to idle cash",
});

const toRuItem = (
  instrument: ProjectionInstrument,
): SearchableInstrumentItem => ({
  instrument,
  displayName: instrument.name ?? instrument.id,
  typeLabel:
    instrument.startDate > CANONICAL_ANCHOR_DATE
      ? "Плановый"
      : instrument.kind === "term_deposit"
        ? "Вклад"
        : "Накопительный",
  routingLabel:
    instrument.interestRouting.kind === "capitalize"
      ? "Капитализация"
      : instrument.interestRouting.kind === "transfer"
        ? "Перевод на Накопительный счет"
        : "Вывод в свободные средства",
});

describe("getInstrumentFilterCounts", () => {
  it("partitions canonical portfolio and matured deposits into all, deposits, savings, and planned", () => {
    const maturedDeposit = createTermDeposit({
      id: "matured-dep",
      name: "Old Deposit",
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-10-01",
      maturityDate: "2026-09-30",
    });
    const instruments = [
      ...createCanonicalPortfolioInstruments(),
      maturedDeposit,
    ];

    expect(
      getInstrumentFilterCounts(instruments, CANONICAL_ANCHOR_DATE),
    ).toEqual({
      all: 8,
      deposits: 6,
      savings: 1,
      planned: 1,
    });
  });

  it("returns zero counts for an empty portfolio", () => {
    expect(getInstrumentFilterCounts([], CANONICAL_ANCHOR_DATE)).toEqual({
      all: 0,
      deposits: 0,
      savings: 0,
      planned: 0,
    });
  });
});

describe("sortInstrumentsByLifecycle", () => {
  it("orders Active -> Planned -> Matured stably and preserves maturityDate === anchor as active", () => {
    const maturedOne = createTermDeposit({
      id: "matured-1",
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-10-01",
      maturityDate: "2026-08-01",
    });
    const plannedOne = createTermDeposit({
      id: "planned-1",
      startDate: "2026-11-01",
      balanceAnchorDate: "2026-11-01",
      maturityDate: "2027-05-01",
    });
    const activeSavings = createSavingsAccount({
      id: "active-1",
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-10-01",
    });
    const maturedTwo = createTermDeposit({
      id: "matured-2",
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-10-01",
      maturityDate: "2026-09-30",
    });
    const activeMaturingToday = createTermDeposit({
      id: "active-2",
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-10-01",
      maturityDate: "2026-10-01",
    });
    const plannedTwo = createSavingsAccount({
      id: "planned-2",
      startDate: "2026-12-01",
      balanceAnchorDate: "2026-12-01",
    });

    const items = [
      maturedOne,
      plannedOne,
      activeSavings,
      maturedTwo,
      activeMaturingToday,
      plannedTwo,
    ].map(toEnItem);

    const sorted = sortInstrumentsByLifecycle(items, CANONICAL_ANCHOR_DATE);

    expect(sorted.map((item) => item.instrument.id)).toEqual([
      "active-1",
      "active-2",
      "planned-1",
      "planned-2",
      "matured-1",
      "matured-2",
    ]);
  });
});

describe("filterAndSearchInstruments", () => {
  it("filters by type including matured deposits under deposits and searches case-insensitively", () => {
    const maturedDeposit = createTermDeposit({
      id: "matured-rub",
      name: "Matured RUB Deposit",
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-10-01",
      maturityDate: "2026-09-30",
    });
    const items = [
      maturedDeposit,
      ...createCanonicalPortfolioInstruments(),
    ].map(toEnItem);

    const allOrdered = filterAndSearchInstruments(
      items,
      "all",
      "",
      CANONICAL_ANCHOR_DATE,
    );
    expect(allOrdered[allOrdered.length - 1].instrument.id).toBe("matured-rub");
    expect(allOrdered[allOrdered.length - 2].instrument.id).toBe(
      "bank-c-rollover-deposit",
    );

    const depositsOnly = filterAndSearchInstruments(
      items,
      "deposits",
      "",
      CANONICAL_ANCHOR_DATE,
    );
    expect(depositsOnly.map((item) => item.instrument.id)).toEqual([
      "bank-a-deposit",
      "bank-b-deposit",
      "bank-c-deposit",
      "bank-d-deposit",
      "bank-f-usd-deposit",
      "matured-rub",
    ]);

    const savingsOnly = filterAndSearchInstruments(
      items,
      "savings",
      "",
      CANONICAL_ANCHOR_DATE,
    );
    expect(savingsOnly.map((item) => item.instrument.id)).toEqual([
      "bank-e-savings",
    ]);

    const plannedOnly = filterAndSearchInstruments(
      items,
      "planned",
      "",
      CANONICAL_ANCHOR_DATE,
    );
    expect(plannedOnly.map((item) => item.instrument.id)).toEqual([
      "bank-c-rollover-deposit",
    ]);

    const usdDeposits = filterAndSearchInstruments(
      items,
      "deposits",
      "  usd ",
      CANONICAL_ANCHOR_DATE,
    );
    expect(usdDeposits.map((item) => item.instrument.id)).toEqual([
      "bank-f-usd-deposit",
    ]);

    const noMatches = filterAndSearchInstruments(
      items,
      "savings",
      "USD",
      CANONICAL_ANCHOR_DATE,
    );
    expect(noMatches).toEqual([]);
  });

  it("matches Russian localized type, routing, and currency labels", () => {
    const items = createCanonicalPortfolioInstruments().map(toRuItem);

    const ruDeposits = filterAndSearchInstruments(
      items,
      "all",
      "вклад",
      CANONICAL_ANCHOR_DATE,
    );
    expect(ruDeposits.map((item) => item.instrument.id)).toEqual([
      "bank-a-deposit",
      "bank-b-deposit",
      "bank-c-deposit",
      "bank-d-deposit",
      "bank-f-usd-deposit",
    ]);

    const ruSavings = filterAndSearchInstruments(
      items,
      "all",
      "накопительный",
      CANONICAL_ANCHOR_DATE,
    );
    expect(ruSavings.map((item) => item.instrument.id)).toEqual([
      "bank-a-deposit",
      "bank-b-deposit",
      "bank-c-deposit",
      "bank-d-deposit",
      "bank-e-savings",
      "bank-c-rollover-deposit",
    ]);

    const ruCapitalize = filterAndSearchInstruments(
      items,
      "all",
      "КАПИТАЛИЗАЦИЯ",
      CANONICAL_ANCHOR_DATE,
    );
    expect(ruCapitalize.map((item) => item.instrument.id)).toEqual([
      "bank-e-savings",
      "bank-f-usd-deposit",
    ]);

    const ruUsd = filterAndSearchInstruments(
      items,
      "all",
      "usd",
      CANONICAL_ANCHOR_DATE,
    );
    expect(ruUsd.map((item) => item.instrument.id)).toEqual([
      "bank-f-usd-deposit",
    ]);
  });
});
