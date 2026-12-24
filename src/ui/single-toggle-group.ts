import type {
  SingleSelectionChangeHandler,
  ToggleSelectionValue,
} from "@/utils/toggle-selection";
import * as ToggleGroupPrimitive from "@rn-primitives/toggle-group";
import type * as React from "react";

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

export type { SingleToggleGroupProps };
