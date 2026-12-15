import type {
  SingleSelectionChangeHandler,
  ToggleSelectionValue,
} from "@/utils/toggle-selection";
import * as ToggleGroupPrimitive from "@rn-primitives/toggle-group";
import type * as React from "react";
import { Platform } from "react-native";

interface SingleToggleGroupMarker {
  readonly type: "single";
}

type OmittedToggleRootKeys = "type" | "value" | "onValueChange";

type SingleToggleRootBaseProps = Omit<
  Extract<
    React.ComponentProps<typeof ToggleGroupPrimitive.Root>,
    SingleToggleGroupMarker
  >,
  OmittedToggleRootKeys
>;

interface SingleToggleGroupProps extends SingleToggleRootBaseProps {
  readonly value: ToggleSelectionValue;
  readonly onValueChange?: SingleSelectionChangeHandler;
}

const TOGGLE_ITEM_WEB_CLASS = Platform.select({
  web: "focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:pointer-events-none disabled:cursor-not-allowed",
});

export { TOGGLE_ITEM_WEB_CLASS, type SingleToggleGroupProps };
