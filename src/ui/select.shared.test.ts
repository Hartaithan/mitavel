import {
  applySelectDismiss,
  applySelectOption,
  applySelectTriggerPress,
  isSelectOptionSelected,
  resolveSelectDisplayText,
  shouldApplySelectOpenChange,
} from "./select.shared";

describe("resolveSelectDisplayText", () => {
  it("returns placeholder when value is undefined", () => {
    expect(resolveSelectDisplayText(undefined, "Choose an option")).toBe(
      "Choose an option",
    );
  });

  it("returns option label when value is selected", () => {
    expect(
      resolveSelectDisplayText(
        { value: "bond", label: "Treasury Bond" },
        "Choose an option",
      ),
    ).toBe("Treasury Bond");
  });
});

describe("isSelectOptionSelected", () => {
  it("returns false when selected option is undefined", () => {
    expect(isSelectOptionSelected(undefined, "bond")).toBe(false);
  });

  it("returns true when selected option value matches", () => {
    expect(
      isSelectOptionSelected({ value: "bond", label: "Treasury Bond" }, "bond"),
    ).toBe(true);
  });

  it("returns false when selected option value does not match", () => {
    expect(
      isSelectOptionSelected(
        { value: "bond", label: "Treasury Bond" },
        "deposit",
      ),
    ).toBe(false);
  });
});

describe("applySelectOption", () => {
  it("calls onValueChange, closes sheet, and returns the selected option", () => {
    const onValueChange = jest.fn();
    const setOpen = jest.fn();
    const option = { value: "monthly", label: "Monthly" };

    const result = applySelectOption(option, {
      onValueChange,
      setOpen,
    });

    expect(result).toEqual(option);
    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange).toHaveBeenCalledWith(option);
    expect(setOpen).toHaveBeenCalledTimes(1);
    expect(setOpen).toHaveBeenCalledWith(false);
  });

  it("returns null without calling callbacks when root is disabled", () => {
    const onValueChange = jest.fn();
    const setOpen = jest.fn();

    const result = applySelectOption(
      { value: "monthly", label: "Monthly" },
      {
        disabled: true,
        onValueChange,
        setOpen,
      },
    );

    expect(result).toBeNull();
    expect(onValueChange).not.toHaveBeenCalled();
    expect(setOpen).not.toHaveBeenCalled();
  });

  it("returns null without calling callbacks when item is disabled", () => {
    const onValueChange = jest.fn();
    const setOpen = jest.fn();

    const result = applySelectOption(
      { value: "monthly", label: "Monthly" },
      {
        itemDisabled: true,
        onValueChange,
        setOpen,
      },
    );

    expect(result).toBeNull();
    expect(onValueChange).not.toHaveBeenCalled();
    expect(setOpen).not.toHaveBeenCalled();
  });
});

describe("applySelectDismiss", () => {
  it("closes the sheet via setOpen(false)", () => {
    const setOpen = jest.fn();

    applySelectDismiss(setOpen);

    expect(setOpen).toHaveBeenCalledTimes(1);
    expect(setOpen).toHaveBeenCalledWith(false);
  });
});

describe("applySelectTriggerPress", () => {
  it("toggles open state from closed to open and open to closed", () => {
    const setOpen = jest.fn();

    expect(applySelectTriggerPress({ open: false, setOpen })).toBe(true);
    expect(setOpen).toHaveBeenCalledWith(true);

    expect(applySelectTriggerPress({ open: true, setOpen })).toBe(true);
    expect(setOpen).toHaveBeenCalledWith(false);
  });

  it("returns false without calling setOpen when disabled", () => {
    const setOpen = jest.fn();

    expect(
      applySelectTriggerPress({ open: false, disabled: true, setOpen }),
    ).toBe(false);
    expect(setOpen).not.toHaveBeenCalled();
  });
});

describe("shouldApplySelectOpenChange", () => {
  it("allows opening and closing when enabled", () => {
    expect(shouldApplySelectOpenChange(true, false)).toBe(true);
    expect(shouldApplySelectOpenChange(false, false)).toBe(true);
  });

  it("blocks opening when disabled while still allowing closing", () => {
    expect(shouldApplySelectOpenChange(true, true)).toBe(false);
    expect(shouldApplySelectOpenChange(false, true)).toBe(true);
  });
});
