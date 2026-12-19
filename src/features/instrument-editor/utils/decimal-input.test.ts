import {
  formatPlainDecimal,
  formatRatioAsPercentInput,
  parseDecimalInput,
  parsePositiveIntInput,
  shiftDecimalExponent,
} from "@/features/instrument-editor/utils/decimal-input";

describe("parseDecimalInput", () => {
  it("parses integer and decimal strings with dot or comma separators", () => {
    expect(parseDecimalInput("1000")).toEqual({ ok: true, value: 1000 });
    expect(parseDecimalInput("12.5")).toEqual({ ok: true, value: 12.5 });
    expect(parseDecimalInput("12,5")).toEqual({ ok: true, value: 12.5 });
    expect(parseDecimalInput(".75")).toEqual({ ok: true, value: 0.75 });
    expect(parseDecimalInput(",75")).toEqual({ ok: true, value: 0.75 });
    expect(parseDecimalInput("42.")).toEqual({ ok: true, value: 42 });
    expect(parseDecimalInput("-15.25")).toEqual({ ok: true, value: -15.25 });
    expect(parseDecimalInput("-0")).toEqual({ ok: true, value: 0 });
  });

  it("strips regular spaces, tabs, and non-breaking spaces", () => {
    expect(parseDecimalInput(" 1 000 000,50 ")).toEqual({
      ok: true,
      value: 1_000_000.5,
    });
    expect(parseDecimalInput("500\u00A0000\u202F.25")).toEqual({
      ok: true,
      value: 500_000.25,
    });
  });

  it("returns empty for blank or whitespace-only inputs", () => {
    expect(parseDecimalInput("")).toEqual({ ok: false, reason: "empty" });
    expect(parseDecimalInput("  \u00A0 \t ")).toEqual({
      ok: false,
      reason: "empty",
    });
  });

  it("rejects scientific notation, multiple separators, and non-numeric strings", () => {
    const invalidInputs = [
      "1e5",
      "1E-2",
      "1.2.3",
      "1,2,3",
      "1,234.56",
      "NaN",
      "Infinity",
      "-Infinity",
      "abc",
      "12px",
      ".",
      ",",
      "-",
      "+",
      "-.",
      "1_000",
    ];
    for (const raw of invalidInputs) {
      expect(parseDecimalInput(raw)).toEqual({ ok: false, reason: "invalid" });
    }
  });
});

describe("parsePositiveIntInput", () => {
  it("parses positive integers and rejects empty, zero, negative, or fractional values", () => {
    expect(parsePositiveIntInput(" 15 ")).toEqual({ ok: true, value: 15 });
    expect(parsePositiveIntInput("31")).toEqual({ ok: true, value: 31 });
    expect(parsePositiveIntInput("")).toEqual({ ok: false, reason: "empty" });
    expect(parsePositiveIntInput("0")).toEqual({
      ok: false,
      reason: "invalid",
    });
    expect(parsePositiveIntInput("-1")).toEqual({
      ok: false,
      reason: "invalid",
    });
    expect(parsePositiveIntInput("1.5")).toEqual({
      ok: false,
      reason: "invalid",
    });
    expect(parsePositiveIntInput("1e2")).toEqual({
      ok: false,
      reason: "invalid",
    });
  });
});

describe("decimal exponent helpers", () => {
  it("converts annual rate ratios and percentages without float multiplication drift", () => {
    expect(formatRatioAsPercentInput(0.14)).toBe("14");
    expect(formatRatioAsPercentInput(0.125)).toBe("12.5");
    expect(formatRatioAsPercentInput(0.07)).toBe("7");
    expect(formatRatioAsPercentInput(1e-9)).toBe("0.0000001");
    expect(shiftDecimalExponent(14, -2)).toBe(0.14);
    expect(shiftDecimalExponent(16.5, -2)).toBe(0.165);
    expect(formatPlainDecimal(0)).toBe("0");
  });
});
