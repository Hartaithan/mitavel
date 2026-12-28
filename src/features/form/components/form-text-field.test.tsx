import { FormTextField } from "@/features/form/components/form-text-field";
import { en } from "@/i18n/locales/en";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { Keyboard, Platform } from "react-native";

jest.mock("@rn-primitives/slot", () => ({
  Slot: ({ children }: { readonly children?: ReactNode }) => children,
}));

jest.mock("@rn-primitives/label", () => {
  const rn = jest.requireActual<typeof import("react-native")>("react-native");
  return {
    Root: (props: Record<string, unknown>) => <rn.View {...props} />,
    Text: (props: Record<string, unknown>) => <rn.Text {...props} />,
  };
});

interface JsonNode {
  readonly type: string;
  readonly props?: Readonly<Record<string, unknown>>;
  readonly children?: readonly (JsonNode | string)[] | null;
}

const findNodeByNativeId = (
  node: JsonNode | readonly JsonNode[] | string | null,
  nativeID: string,
): JsonNode | null => {
  if (node === null || typeof node === "string") return null;
  if (Array.isArray(node)) {
    for (const child of node) {
      const match = findNodeByNativeId(child, nativeID);
      if (match !== null) return match;
    }
    return null;
  }
  const jsonNode = node as JsonNode;
  if (jsonNode.props?.nativeID === nativeID) return jsonNode;
  if (!jsonNode.children) return null;
  for (const child of jsonNode.children) {
    const match = findNodeByNativeId(child, nativeID);
    if (match !== null) return match;
  }
  return null;
};

const originalPlatformOS = Platform.OS;

const setPlatformOS = (os: typeof Platform.OS): void => {
  Object.defineProperty(Platform, "OS", {
    configurable: true,
    value: os,
  });
};

describe("FormTextField KeyboardAccessory wiring", () => {
  afterEach(() => {
    setPlatformOS(originalPlatformOS);
    jest.restoreAllMocks();
  });

  it("wires a matching inputAccessoryViewID and KeyboardAccessory for numeric fields on iOS", async () => {
    setPlatformOS("ios");
    const dismissSpy = jest
      .spyOn(Keyboard, "dismiss")
      .mockImplementation(() => {});
    const onChangeText = jest.fn();

    await render(
      <FormTextField
        label="Principal"
        value="250000"
        onChangeText={onChangeText}
        numeric={true}
        keyboardType="decimal-pad"
      />,
    );

    const input = screen.getByDisplayValue("250000");
    const accessoryId = input.props.inputAccessoryViewID as string | undefined;

    expect(typeof accessoryId).toBe("string");
    expect(accessoryId).toBeTruthy();

    const accessoryNode = findNodeByNativeId(
      screen.toJSON() as JsonNode | null,
      accessoryId as string,
    );
    expect(accessoryNode).not.toBeNull();

    await fireEvent.press(screen.getByText(en.common.done));
    expect(dismissSpy).toHaveBeenCalledTimes(1);
    expect(onChangeText).not.toHaveBeenCalled();
    expect(input.props.value).toBe("250000");
  });

  it("omits KeyboardAccessory and inputAccessoryViewID for non-numeric fields", async () => {
    setPlatformOS("ios");

    await render(
      <FormTextField
        label="Instrument Name"
        value="Treasury Deposit"
        onChangeText={jest.fn()}
      />,
    );

    const input = screen.getByDisplayValue("Treasury Deposit");
    expect(input.props.inputAccessoryViewID).toBeUndefined();
    expect(screen.queryByText(en.common.done)).toBeNull();
  });

  it("omits KeyboardAccessory and inputAccessoryViewID for disabled numeric fields", async () => {
    setPlatformOS("ios");

    await render(
      <FormTextField
        label="Locked Principal"
        value="100000"
        onChangeText={jest.fn()}
        numeric={true}
        disabled={true}
      />,
    );

    const input = screen.getByDisplayValue("100000");
    expect(input.props.inputAccessoryViewID).toBeUndefined();
    expect(input.props.editable).toBe(false);
    expect(screen.queryByText(en.common.done)).toBeNull();
  });

  it("applies figure font, tabular numerals, localized decimal edits, and invalid negative error styling", async () => {
    const onChangeText = jest.fn();

    await render(
      <FormTextField
        label="Annual Rate"
        value="12,5"
        onChangeText={onChangeText}
        numeric={true}
        error={{
          key: "portfolio.validation.anchorAfterCalculationDate",
          params: { date: "2026-03-15" },
        }}
        description="Nominal annual rate"
      />,
    );

    const input = screen.getByDisplayValue("12,5");
    expect(String(input.props.className)).toContain("font-figure");
    expect(String(input.props.className)).toContain("tabular-nums");
    expect(String(input.props.className)).toContain("border-negative");
    expect(String(input.props.className)).toContain("min-h-11");

    await fireEvent.changeText(input, "13,25");
    expect(onChangeText).toHaveBeenCalledWith("13,25");

    expect(screen.getByText("Annual Rate")).toBeTruthy();
    expect(screen.getByText("Nominal annual rate")).toBeTruthy();
    const alert = screen.getByRole("alert");
    expect(String(alert.props.className)).toContain("text-negative");
  });
});
