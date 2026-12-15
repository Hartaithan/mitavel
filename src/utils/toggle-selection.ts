type ToggleSelectionValue = string | undefined;

type SingleSelectionChangeHandler = (value: string) => void;

type ToggleRootValueChangeHandler = (value: ToggleSelectionValue) => void;

const guardSingleSelection = (
  currentValue: ToggleSelectionValue,
  nextValue: ToggleSelectionValue,
): ToggleSelectionValue => {
  if (!nextValue || nextValue === currentValue) return undefined;
  return nextValue;
};

const createSingleSelectionHandler = (
  currentValue: ToggleSelectionValue,
  onValueChange?: SingleSelectionChangeHandler,
): ToggleRootValueChangeHandler => {
  return (nextValue) => {
    const resolved = guardSingleSelection(currentValue, nextValue);
    if (resolved !== undefined) onValueChange?.(resolved);
  };
};

export {
  createSingleSelectionHandler,
  guardSingleSelection,
  type SingleSelectionChangeHandler,
  type ToggleRootValueChangeHandler,
  type ToggleSelectionValue,
};
