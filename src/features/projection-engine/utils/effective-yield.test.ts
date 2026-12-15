import { computeEffectiveYield } from "@/features/projection-engine/utils/effective-yield";

describe("computeEffectiveYield", () => {
  it("computes after-tax and positive real annual rate under official inflation", () => {
    const result = computeEffectiveYield({
      nominalAnnualRate: 0.12,
      afterTaxEnabled: true,
      taxDragRatio: 0.13,
      inflationBasis: "official",
      officialInflationRate: 0.07,
      personalInflationRate: 0.14,
    });

    expect(result.nominalAnnualRate).toBe(0.12);
    expect(result.afterTaxAnnualRate).toBeCloseTo(0.1044, 10);
    expect(result.realAnnualRate).toBeGreaterThan(0);
    expect(result.realAnnualRate).toBeCloseTo(
      (1 + 0.1044) / (1 + 0.07) - 1,
      10,
    );
  });

  it("computes after-tax and negative real annual rate under higher personal inflation", () => {
    const result = computeEffectiveYield({
      nominalAnnualRate: 0.12,
      afterTaxEnabled: true,
      taxDragRatio: 0.13,
      inflationBasis: "personal",
      officialInflationRate: 0.07,
      personalInflationRate: 0.14,
    });

    expect(result.nominalAnnualRate).toBe(0.12);
    expect(result.afterTaxAnnualRate).toBeCloseTo(0.1044, 10);
    expect(result.realAnnualRate).toBeLessThan(0);
    expect(result.realAnnualRate).toBeCloseTo(
      (1 + 0.1044) / (1 + 0.14) - 1,
      10,
    );
  });

  it("skips tax drag when afterTaxEnabled is false while applying inflation", () => {
    const result = computeEffectiveYield({
      nominalAnnualRate: 0.12,
      afterTaxEnabled: false,
      taxDragRatio: 0.13,
      inflationBasis: "official",
      officialInflationRate: 0.07,
    });

    expect(result.nominalAnnualRate).toBe(0.12);
    expect(result.afterTaxAnnualRate).toBe(0.12);
    expect(result.realAnnualRate).toBeCloseTo((1 + 0.12) / (1 + 0.07) - 1, 10);
  });

  it("returns nominal rate for both after-tax and real rates when both toggles are off", () => {
    const result = computeEffectiveYield({
      nominalAnnualRate: 0.12,
      afterTaxEnabled: false,
      taxDragRatio: 0.13,
      inflationBasis: "off",
      officialInflationRate: 0.07,
      personalInflationRate: 0.14,
    });

    expect(result.nominalAnnualRate).toBe(0.12);
    expect(result.afterTaxAnnualRate).toBe(0.12);
    expect(result.realAnnualRate).toBe(0.12);
  });

  it("matches afterTaxAnnualRate when inflationBasis is off and afterTaxEnabled is true", () => {
    const result = computeEffectiveYield({
      nominalAnnualRate: 0.12,
      afterTaxEnabled: true,
      taxDragRatio: 0.13,
      inflationBasis: "off",
    });

    expect(result.afterTaxAnnualRate).toBeCloseTo(0.1044, 10);
    expect(result.realAnnualRate).toBe(result.afterTaxAnnualRate);
  });

  it("handles zero rates, boundary tax ratios, and omitted optional fields", () => {
    expect(
      computeEffectiveYield({
        nominalAnnualRate: 0,
        afterTaxEnabled: true,
        taxDragRatio: 0.13,
        inflationBasis: "official",
        officialInflationRate: 0.05,
      }),
    ).toEqual({
      nominalAnnualRate: 0,
      afterTaxAnnualRate: 0,
      realAnnualRate: 1 / 1.05 - 1,
    });

    expect(
      computeEffectiveYield({
        nominalAnnualRate: 0.1,
        afterTaxEnabled: true,
        taxDragRatio: 0,
        inflationBasis: "official",
        officialInflationRate: 0,
      }),
    ).toEqual({
      nominalAnnualRate: 0.1,
      afterTaxAnnualRate: 0.1,
      realAnnualRate: 0.1,
    });

    expect(
      computeEffectiveYield({
        nominalAnnualRate: 0.1,
        afterTaxEnabled: true,
        taxDragRatio: 1,
        inflationBasis: "off",
      }),
    ).toEqual({
      nominalAnnualRate: 0.1,
      afterTaxAnnualRate: 0,
      realAnnualRate: 0,
    });

    expect(
      computeEffectiveYield({
        nominalAnnualRate: 0.08,
        afterTaxEnabled: true,
        inflationBasis: "personal",
      }),
    ).toEqual({
      nominalAnnualRate: 0.08,
      afterTaxAnnualRate: 0.08,
      realAnnualRate: 0.08,
    });
  });

  it("throws RangeError on non-finite or negative nominalAnnualRate", () => {
    for (const badRate of [Number.NaN, Infinity, -Infinity, -0.01]) {
      expect(() =>
        computeEffectiveYield({
          nominalAnnualRate: badRate,
          afterTaxEnabled: false,
          inflationBasis: "off",
        }),
      ).toThrow(RangeError);
    }
  });

  it("throws RangeError on invalid taxDragRatio even when afterTaxEnabled is false", () => {
    for (const badRatio of [Number.NaN, Infinity, -Infinity, -0.01, 1.01]) {
      expect(() =>
        computeEffectiveYield({
          nominalAnnualRate: 0.1,
          afterTaxEnabled: false,
          taxDragRatio: badRatio,
          inflationBasis: "off",
        }),
      ).toThrow(RangeError);
    }
  });

  it("throws RangeError on invalid inflation rates even when inflationBasis is off", () => {
    for (const badRate of [Number.NaN, Infinity, -Infinity, -0.01]) {
      expect(() =>
        computeEffectiveYield({
          nominalAnnualRate: 0.1,
          afterTaxEnabled: false,
          inflationBasis: "off",
          officialInflationRate: badRate,
        }),
      ).toThrow(RangeError);

      expect(() =>
        computeEffectiveYield({
          nominalAnnualRate: 0.1,
          afterTaxEnabled: false,
          inflationBasis: "off",
          personalInflationRate: badRate,
        }),
      ).toThrow(RangeError);
    }
  });
});
