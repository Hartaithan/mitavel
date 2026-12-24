import { KeyboardAccessory } from "@/ui/keyboard-accessory";
import { KeyboardAccessory as WebKeyboardAccessory } from "@/ui/keyboard-accessory.web";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { Keyboard, Platform } from "react-native";

jest.mock("@rn-primitives/slot", () => ({
  Slot: ({ children }: { readonly children?: ReactNode }) => children,
}));

const originalPlatformOS = Platform.OS;

const setPlatformOS = (os: typeof Platform.OS): void => {
  Object.defineProperty(Platform, "OS", {
    configurable: true,
    value: os,
  });
};

describe("KeyboardAccessory", () => {
  afterEach(() => {
    setPlatformOS(originalPlatformOS);
    jest.restoreAllMocks();
  });

  it("renders an iOS InputAccessoryView with a localized Done button that dismisses the keyboard", async () => {
    setPlatformOS("ios");
    const dismissSpy = jest
      .spyOn(Keyboard, "dismiss")
      .mockImplementation(() => {});

    await render(
      <KeyboardAccessory nativeID="numeric-field-1" doneLabel="Done" />,
    );

    const tree = screen.toJSON();
    expect(tree).not.toBeNull();
    expect(Array.isArray(tree)).toBe(false);
    if (tree !== null && !Array.isArray(tree)) {
      expect(tree.props.nativeID).toBe("numeric-field-1");
    }

    await fireEvent.press(screen.getByText("Done"));
    expect(dismissSpy).toHaveBeenCalledTimes(1);
  });

  it("returns null on Android", async () => {
    setPlatformOS("android");

    await render(
      <KeyboardAccessory nativeID="numeric-field-1" doneLabel="Done" />,
    );

    expect(screen.toJSON()).toBeNull();
  });

  it("returns null in the web implementation", async () => {
    setPlatformOS("web");

    await render(
      <WebKeyboardAccessory nativeID="numeric-field-1" doneLabel="Done" />,
    );

    expect(screen.toJSON()).toBeNull();
  });
});
