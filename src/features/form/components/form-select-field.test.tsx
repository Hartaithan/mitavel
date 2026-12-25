import { FormSelectField } from "@/features/form/components/form-select-field";
import { createSelectOptions } from "@/features/form/utils/select-options";
import { fireEvent, render, screen } from "@testing-library/react-native";
import * as React from "react";

interface MockBottomSheetSurfaceProps {
  readonly open: boolean;
  readonly children?: React.ReactNode;
}

jest.mock("@/ui/bottom-sheet-surface", () => ({
  BottomSheetSurface: ({ open, children }: MockBottomSheetSurfaceProps) =>
    open ? children : null,
}));

interface MockSlotProps {
  readonly children?: React.ReactNode;
}

jest.mock("@rn-primitives/slot", () => ({
  Slot: ({ children }: MockSlotProps) => children,
}));

jest.mock("uniwind", () => ({
  withUniwind: (Component: React.ComponentType<unknown>) => Component,
}));

jest.mock("lucide-react-native", () => ({
  Check: () => null,
  ChevronDown: () => null,
  X: () => null,
}));

const EMPTY_OPTIONS = createSelectOptions<string>([]);

describe("FormSelectField", () => {
  it("renders default localized empty message when opened with no options", async () => {
    await render(
      <FormSelectField
        label="Target"
        value=""
        options={EMPTY_OPTIONS}
        placeholder="Choose target"
        onValueChange={jest.fn()}
      />,
    );

    await fireEvent.press(screen.getByRole("combobox"));

    expect(screen.getByText("No options available")).toBeTruthy();
  });

  it("renders custom emptyLabel when provided for an empty option list", async () => {
    await render(
      <FormSelectField
        label="Target"
        value=""
        options={EMPTY_OPTIONS}
        placeholder="Choose target"
        emptyLabel="Add an eligible instrument first"
        onValueChange={jest.fn()}
      />,
    );

    await fireEvent.press(screen.getByRole("combobox"));

    expect(screen.getByText("Add an eligible instrument first")).toBeTruthy();
  });
});
