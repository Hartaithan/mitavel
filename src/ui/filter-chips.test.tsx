import { Badge } from "@/ui/badge";
import { FilterChips, FilterChipsItem } from "@/ui/filter-chips";
import { filterChipTextVariants } from "@/ui/filter-chips.shared";
import {
  FilterChips as WebFilterChips,
  FilterChipsItem as WebFilterChipsItem,
} from "@/ui/filter-chips.web";
import { Text } from "@/ui/text";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactNode } from "react";

jest.mock("@rn-primitives/slot", () => ({
  Slot: ({ children }: { readonly children?: ReactNode }) => children,
}));

const getPillClassName = (testID: string): string => {
  const item = screen.getByTestId(testID);
  const firstChild = item.children[0];
  if (typeof firstChild === "string" || !firstChild) return "";
  return String(firstChild.props.className ?? "");
};

describe("FilterChips", () => {
  it("keeps font weight constant across active and inactive states to prevent layout shift", () => {
    expect(filterChipTextVariants({ selected: true })).toContain(
      "font-sans-medium",
    );
    expect(filterChipTextVariants({ selected: false })).toContain(
      "font-sans-medium",
    );
    expect(filterChipTextVariants({ selected: true })).not.toContain(
      "font-sans-semibold",
    );
  });

  describe("native", () => {
    it("renders inside a single-row horizontal ScrollView with accessible hit targets", async () => {
      const handleChange = jest.fn();

      await render(
        <FilterChips value="all" onValueChange={handleChange}>
          <FilterChipsItem value="all" testID="chip-all">
            <Text>Все инструменты</Text>
          </FilterChipsItem>
          <FilterChipsItem value="deposits" testID="chip-deposits">
            <Text>Срочные вклады</Text>
          </FilterChipsItem>
        </FilterChips>,
      );

      const tree = screen.toJSON();
      expect(tree).not.toBeNull();
      expect(Array.isArray(tree)).toBe(false);
      if (tree !== null && !Array.isArray(tree)) {
        expect(tree.type).toBe("RCTScrollView");
        expect(tree.props.horizontal).toBe(true);
        expect(tree.props.showsHorizontalScrollIndicator).toBe(false);
      }
      expect(screen.getByTestId("chip-all").props.className).toContain(
        "min-h-11",
      );
      expect(screen.getByTestId("chip-deposits").props.className).toContain(
        "min-h-11",
      );
    });

    it("updates selection for inactive items and ignores re-tapping the active item", async () => {
      const handleChange = jest.fn();

      await render(
        <FilterChips value="all" onValueChange={handleChange}>
          <FilterChipsItem value="all">
            <Text>All</Text>
          </FilterChipsItem>
          <FilterChipsItem value="deposits">
            <Text>Deposits</Text>
          </FilterChipsItem>
          <FilterChipsItem value="planned" disabled={true}>
            <Text>Planned</Text>
          </FilterChipsItem>
        </FilterChips>,
      );

      await fireEvent.press(screen.getByText("All"));
      expect(handleChange).not.toHaveBeenCalled();

      await fireEvent.press(screen.getByText("Planned"));
      expect(handleChange).not.toHaveBeenCalled();

      await fireEvent.press(screen.getByText("Deposits"));
      expect(handleChange).toHaveBeenCalledTimes(1);
      expect(handleChange).toHaveBeenCalledWith("deposits");
    });

    it("supports rich children such as text and badges", async () => {
      await render(
        <FilterChips value="savings" onValueChange={() => {}}>
          <FilterChipsItem value="savings">
            <Text>Savings</Text>
            <Badge variant="secondary">
              <Text>3</Text>
            </Badge>
          </FilterChipsItem>
        </FilterChips>,
      );

      expect(screen.getByText("Savings")).toBeTruthy();
      expect(screen.getByText("3")).toBeTruthy();
    });
  });

  describe("web", () => {
    it("wraps chips without ScrollView and applies pointer and hover affordances", async () => {
      const handleChange = jest.fn();

      await render(
        <WebFilterChips
          value="all"
          onValueChange={handleChange}
          testID="web-chips-root"
        >
          <WebFilterChipsItem value="all" testID="web-chip-all">
            <Text>Все инструменты</Text>
          </WebFilterChipsItem>
          <WebFilterChipsItem value="deposits" testID="web-chip-deposits">
            <Text>Срочные вклады</Text>
          </WebFilterChipsItem>
        </WebFilterChips>,
      );

      const tree = screen.toJSON();
      expect(tree).not.toBeNull();
      expect(Array.isArray(tree)).toBe(false);
      if (tree !== null && !Array.isArray(tree)) {
        expect(tree.type).not.toBe("RCTScrollView");
      }
      expect(screen.getByTestId("web-chips-root").props.className).toContain(
        "flex-wrap",
      );

      const depositItem = screen.getByTestId("web-chip-deposits");
      expect(depositItem.props.className).toContain("min-h-11");
      expect(depositItem.props.className).toContain("cursor-pointer");
      expect(depositItem.props.className).toContain("group");
      expect(getPillClassName("web-chip-all")).toContain(
        "group-hover:bg-chip-active/90",
      );
      expect(getPillClassName("web-chip-all")).toContain(
        "motion-reduce:transition-none",
      );
      expect(getPillClassName("web-chip-deposits")).toContain(
        "group-hover:bg-secondary/80",
      );
    });

    it("enforces guarded single selection and suppresses hover styles on disabled items", async () => {
      const handleChange = jest.fn();

      await render(
        <WebFilterChips value="all" onValueChange={handleChange}>
          <WebFilterChipsItem value="all">
            <Text>All</Text>
          </WebFilterChipsItem>
          <WebFilterChipsItem value="savings">
            <Text>Savings</Text>
          </WebFilterChipsItem>
          <WebFilterChipsItem
            value="planned"
            disabled={true}
            testID="web-chip-disabled"
          >
            <Text>Planned</Text>
          </WebFilterChipsItem>
        </WebFilterChips>,
      );

      await fireEvent.press(screen.getByText("All"));
      expect(handleChange).not.toHaveBeenCalled();

      await fireEvent.press(screen.getByText("Planned"));
      expect(handleChange).not.toHaveBeenCalled();

      const disabledItem = screen.getByTestId("web-chip-disabled");
      expect(disabledItem.props.className).toContain("opacity-50");
      expect(disabledItem.props.className).not.toContain("cursor-pointer");
      expect(getPillClassName("web-chip-disabled")).not.toContain(
        "group-hover:",
      );

      await fireEvent.press(screen.getByText("Savings"));
      expect(handleChange).toHaveBeenCalledTimes(1);
      expect(handleChange).toHaveBeenCalledWith("savings");
    });
  });
});
