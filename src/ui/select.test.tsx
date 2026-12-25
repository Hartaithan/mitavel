import {
  Select,
  SelectContent,
  SelectEmpty,
  SelectItem,
  SelectTrigger,
  SelectValue,
  type Option,
} from "@/ui/select";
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

interface TestSelectProps {
  readonly disabled?: boolean;
  readonly defaultValue?: Option;
  readonly onValueChange?: (option: Option) => void;
}

const TestSelect = ({
  disabled = false,
  defaultValue,
  onValueChange,
}: TestSelectProps) => (
  <Select
    title="Select currency"
    closeLabel="Close"
    disabled={disabled}
    defaultValue={defaultValue}
    onValueChange={onValueChange}
  >
    <SelectTrigger>
      <SelectValue placeholder="Choose currency" />
    </SelectTrigger>
    <SelectContent>
      <SelectItem value="usd" label="US Dollar" />
      <SelectItem value="eur" label="Euro" />
    </SelectContent>
  </Select>
);

describe("Select (native)", () => {
  it("opens the sheet when pressing the trigger and displays header title and options", async () => {
    await render(<TestSelect />);

    expect(screen.queryByText("Select currency")).toBeNull();
    expect(screen.queryByText("US Dollar")).toBeNull();

    await fireEvent.press(screen.getByRole("combobox"));

    expect(screen.getByText("Select currency")).toBeTruthy();
    expect(screen.getByText("US Dollar")).toBeTruthy();
    expect(screen.getByText("Euro")).toBeTruthy();
  });

  it("calls onValueChange with { value, label } and closes the sheet when selecting an option", async () => {
    const onValueChange = jest.fn();
    await render(<TestSelect onValueChange={onValueChange} />);

    await fireEvent.press(screen.getByRole("combobox"));
    await fireEvent.press(screen.getByRole("option", { name: "Euro" }));

    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange).toHaveBeenCalledWith({
      value: "eur",
      label: "Euro",
    });
    expect(screen.queryByText("Select currency")).toBeNull();
    expect(screen.getByText("Euro")).toBeTruthy();
  });

  it("dismisses the sheet without calling onValueChange when pressing the close button", async () => {
    const onValueChange = jest.fn();
    await render(<TestSelect onValueChange={onValueChange} />);

    await fireEvent.press(screen.getByRole("combobox"));
    expect(screen.getByText("Select currency")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Close" }));

    expect(onValueChange).not.toHaveBeenCalled();
    expect(screen.queryByText("Select currency")).toBeNull();
    expect(screen.queryByText("US Dollar")).toBeNull();
  });

  it("does not open the sheet or reveal options when disabled", async () => {
    await render(<TestSelect disabled={true} />);

    await fireEvent.press(screen.getByRole("combobox"));

    expect(screen.queryByText("Select currency")).toBeNull();
    expect(screen.queryByText("US Dollar")).toBeNull();
    expect(screen.queryByText("Euro")).toBeNull();
  });

  it("renders SelectEmpty content when opened with no options", async () => {
    await render(
      <Select title="Select target" closeLabel="Close">
        <SelectTrigger>
          <SelectValue placeholder="Choose target" />
        </SelectTrigger>
        <SelectContent>
          <SelectEmpty>No options available</SelectEmpty>
        </SelectContent>
      </Select>,
    );

    await fireEvent.press(screen.getByRole("combobox"));

    expect(screen.getByText("No options available")).toBeTruthy();
  });
});
