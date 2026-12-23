import {
  applyCalendarDateSelection,
  applyTodayDateSelection,
  formatCalendarDisplayDate,
  resolveTodayCalendarDate,
} from "./calendar-date-field.shared";

describe("formatCalendarDisplayDate", () => {
  it("returns placeholder or empty string when value is missing", () => {
    expect(formatCalendarDisplayDate(undefined)).toBe("");
    expect(formatCalendarDisplayDate(null)).toBe("");
    expect(formatCalendarDisplayDate("", undefined, "Pick a date")).toBe(
      "Pick a date",
    );
    expect(formatCalendarDisplayDate(null, undefined, "Pick a date")).toBe(
      "Pick a date",
    );
  });

  it("returns raw ISO value or formatted value when present", () => {
    expect(formatCalendarDisplayDate("2026-05-15")).toBe("2026-05-15");
    expect(
      formatCalendarDisplayDate("2026-05-15", (iso) => `Formatted: ${iso}`),
    ).toBe("Formatted: 2026-05-15");
  });
});

describe("resolveTodayCalendarDate", () => {
  const fixedNow = new Date(2026, 4, 15, 14, 30, 0, 0);

  it("returns today ISO date when no bounds are provided", () => {
    expect(resolveTodayCalendarDate(undefined, fixedNow)).toBe("2026-05-15");
  });

  it("returns today ISO date when strictly inside bounds", () => {
    expect(
      resolveTodayCalendarDate(
        { minDate: "2026-05-01", maxDate: "2026-05-31" },
        fixedNow,
      ),
    ).toBe("2026-05-15");
  });

  it("returns today ISO date when equal to minDate or maxDate boundary", () => {
    expect(
      resolveTodayCalendarDate(
        { minDate: "2026-05-15", maxDate: "2026-05-31" },
        fixedNow,
      ),
    ).toBe("2026-05-15");
    expect(
      resolveTodayCalendarDate(
        { minDate: "2026-05-01", maxDate: "2026-05-15" },
        fixedNow,
      ),
    ).toBe("2026-05-15");
  });

  it("returns null when today is before minDate or after maxDate", () => {
    expect(
      resolveTodayCalendarDate({ minDate: "2026-05-16" }, fixedNow),
    ).toBeNull();
    expect(
      resolveTodayCalendarDate({ maxDate: "2026-05-14" }, fixedNow),
    ).toBeNull();
  });
});

describe("applyCalendarDateSelection", () => {
  it("calls onChange and closes when valid and closeOnSelect is true", () => {
    const onChange = jest.fn();
    const setOpen = jest.fn();

    const result = applyCalendarDateSelection(
      new Date(2026, 4, 10, 12, 0, 0, 0),
      {
        minDate: "2026-05-01",
        maxDate: "2026-05-31",
        onChange,
        closeOnSelect: true,
        setOpen,
      },
    );

    expect(result).toBe("2026-05-10");
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith("2026-05-10");
    expect(setOpen).toHaveBeenCalledTimes(1);
    expect(setOpen).toHaveBeenCalledWith(false);
  });

  it("calls onChange without closing when closeOnSelect is false", () => {
    const onChange = jest.fn();
    const setOpen = jest.fn();

    const result = applyCalendarDateSelection("2026-05-10", {
      minDate: "2026-05-01",
      maxDate: "2026-05-31",
      onChange,
      closeOnSelect: false,
      setOpen,
    });

    expect(result).toBe("2026-05-10");
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith("2026-05-10");
    expect(setOpen).not.toHaveBeenCalled();
  });

  it("returns null without calling onChange or setOpen when out-of-bounds", () => {
    const onChange = jest.fn();
    const setOpen = jest.fn();

    expect(
      applyCalendarDateSelection("2026-04-30", {
        minDate: "2026-05-01",
        maxDate: "2026-05-31",
        onChange,
        closeOnSelect: true,
        setOpen,
      }),
    ).toBeNull();
    expect(
      applyCalendarDateSelection("2026-06-01", {
        minDate: "2026-05-01",
        maxDate: "2026-05-31",
        onChange,
        closeOnSelect: true,
        setOpen,
      }),
    ).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
    expect(setOpen).not.toHaveBeenCalled();
  });

  it("returns null without calling onChange or setOpen when input is invalid", () => {
    const onChange = jest.fn();
    const setOpen = jest.fn();

    expect(
      applyCalendarDateSelection("2025-02-29", {
        onChange,
        closeOnSelect: true,
        setOpen,
      }),
    ).toBeNull();
    expect(
      applyCalendarDateSelection(null, {
        onChange,
        closeOnSelect: true,
        setOpen,
      }),
    ).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
    expect(setOpen).not.toHaveBeenCalled();
  });
});

describe("applyTodayDateSelection", () => {
  const fixedNow = new Date(2026, 4, 15, 9, 15, 0, 0);

  it("calls onChange and closes when today is in bounds and closeOnSelect is true", () => {
    const onChange = jest.fn();
    const setOpen = jest.fn();

    const result = applyTodayDateSelection(
      {
        minDate: "2026-05-01",
        maxDate: "2026-05-31",
        onChange,
        closeOnSelect: true,
        setOpen,
      },
      fixedNow,
    );

    expect(result).toBe("2026-05-15");
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith("2026-05-15");
    expect(setOpen).toHaveBeenCalledTimes(1);
    expect(setOpen).toHaveBeenCalledWith(false);
  });

  it("calls onChange without closing when today is in bounds and closeOnSelect is false", () => {
    const onChange = jest.fn();
    const setOpen = jest.fn();

    const result = applyTodayDateSelection(
      {
        minDate: "2026-05-01",
        maxDate: "2026-05-31",
        onChange,
        closeOnSelect: false,
        setOpen,
      },
      fixedNow,
    );

    expect(result).toBe("2026-05-15");
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith("2026-05-15");
    expect(setOpen).not.toHaveBeenCalled();
  });

  it("returns null without calling onChange or setOpen when today is out-of-bounds", () => {
    const onChange = jest.fn();
    const setOpen = jest.fn();

    expect(
      applyTodayDateSelection(
        {
          minDate: "2026-05-16",
          onChange,
          closeOnSelect: true,
          setOpen,
        },
        fixedNow,
      ),
    ).toBeNull();
    expect(
      applyTodayDateSelection(
        {
          maxDate: "2026-05-14",
          onChange,
          closeOnSelect: true,
          setOpen,
        },
        fixedNow,
      ),
    ).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
    expect(setOpen).not.toHaveBeenCalled();
  });
});
