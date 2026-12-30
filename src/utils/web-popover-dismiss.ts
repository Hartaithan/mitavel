const DIALOG_ROLE_SELECTOR = '[role="dialog"]';
const RADIX_POPPER_WRAPPER_SELECTOR = "[data-radix-popper-content-wrapper]";

interface PreventableEvent {
  readonly preventDefault: () => void;
}

interface PopoverBlurEvent {
  readonly currentTarget: HTMLElement;
  readonly relatedTarget: EventTarget | null;
}

// detects any open radix floating layer (popover/select) mounted above a modal
const hasOpenWebPopper = (): boolean =>
  typeof document !== "undefined" &&
  document.querySelector(RADIX_POPPER_WRAPPER_SELECTOR) !== null;

// blocks radix modal outside-dismissal while a nested popper is open so a backdrop click closes only the popper first
const createModalOutsideDismissHandler =
  <TEvent extends PreventableEvent>(
    onPointerDownOutside?: (event: TEvent) => void,
  ) =>
  (event: TEvent): void => {
    onPointerDownOutside?.(event);
    if (hasOpenWebPopper()) event.preventDefault();
  };

// react-native-web Pressable stops click propagation, which cancels Radix's deferred
// pointerDownOutside; closing on blur keeps single-click passthrough for outside Pressables
const shouldDismissPopoverOnBlur = (
  event: PopoverBlurEvent,
  trigger: HTMLElement | null,
): boolean => {
  const nextFocus = event.relatedTarget;
  if (typeof Node === "undefined" || !(nextFocus instanceof Node)) return false;
  if (event.currentTarget.contains(nextFocus) || trigger?.contains(nextFocus)) {
    return false;
  }
  // let a modal backdrop press be handled by Radix's dismiss layer instead of closing before click
  const ancestorDialog = trigger?.closest(DIALOG_ROLE_SELECTOR) ?? null;
  if (ancestorDialog !== null && !ancestorDialog.contains(nextFocus)) {
    return false;
  }
  return true;
};

const shouldPreserveExternalFocus = (
  active: Element | null,
  trigger: HTMLElement | null,
): boolean => {
  if (typeof HTMLElement === "undefined" || !(active instanceof HTMLElement)) {
    return false;
  }
  if (active === active.ownerDocument.body) return false;
  if (active.closest(RADIX_POPPER_WRAPPER_SELECTOR) !== null) return false;
  return !trigger?.contains(active);
};

// prevents radix onCloseAutoFocus from stealing focus back to the trigger when the user clicked another control
const preservePopoverExternalFocus = (
  event: PreventableEvent,
  trigger: HTMLElement | null,
): void => {
  const active =
    typeof document !== "undefined" ? document.activeElement : null;
  if (shouldPreserveExternalFocus(active, trigger)) {
    event.preventDefault();
  }
};

export {
  createModalOutsideDismissHandler,
  hasOpenWebPopper,
  preservePopoverExternalFocus,
  shouldDismissPopoverOnBlur,
};
