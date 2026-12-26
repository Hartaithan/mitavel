import { FormSelectField } from "@/features/form/components/form-select-field";
import {
  createSelectOptions,
  createStaticSelectOptions,
} from "@/features/form/utils/select-options";
import { getI18n } from "@/i18n/i18n";
import type { StaticTranslationKey } from "@/i18n/models/translation";
import { useSettingsStore } from "@/store/settings";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react-native";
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

type ActionOptionValue = "save" | "cancel" | "delete";

const ACTION_KEY_MAP: Readonly<
  Record<ActionOptionValue, StaticTranslationKey>
> = {
  save: "common.save",
  cancel: "common.cancel",
  delete: "common.delete",
};

const EMPTY_OPTIONS = createSelectOptions<string>([]);
const PRELABELED_OPTIONS = createSelectOptions([
  { value: "usd", label: "US Dollar" },
  { value: "eur", label: "Euro" },
]);
const STATIC_OPTIONS = createStaticSelectOptions(ACTION_KEY_MAP);

describe("FormSelectField", () => {
  const initialLocale = useSettingsStore.getState().locale;

  beforeEach(() => {
    useSettingsStore.getState().setLocale("en");
  });

  afterEach(async () => {
    await cleanup();
    useSettingsStore.getState().setLocale(initialLocale);
  });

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

  it("renders and selects from a pre-labeled SelectOptionCollection", async () => {
    const onValueChange = jest.fn();

    await render(
      <FormSelectField
        label="Currency"
        value="usd"
        options={PRELABELED_OPTIONS}
        placeholder="Choose currency"
        onValueChange={onValueChange}
      />,
    );

    expect(
      within(screen.getByRole("combobox")).getByText("US Dollar"),
    ).toBeTruthy();

    await fireEvent.press(screen.getByRole("combobox"));

    expect(
      screen.getByRole("option", { name: "US Dollar", selected: true }),
    ).toBeTruthy();

    await fireEvent.press(screen.getByRole("option", { name: "Euro" }));

    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange).toHaveBeenCalledWith("eur");
  });

  it("renders and selects from a static keyed StaticSelectOptionCollection", async () => {
    const enT = getI18n("en").t;
    const onValueChange = jest.fn();

    await render(
      <FormSelectField
        label="Action"
        value="save"
        options={STATIC_OPTIONS}
        placeholder="Choose action"
        onValueChange={onValueChange}
      />,
    );

    expect(
      within(screen.getByRole("combobox")).getByText(enT("common.save")),
    ).toBeTruthy();

    await fireEvent.press(screen.getByRole("combobox"));

    expect(
      screen.getByRole("option", {
        name: enT("common.save"),
        selected: true,
      }),
    ).toBeTruthy();

    await fireEvent.press(
      screen.getByRole("option", { name: enT("common.delete") }),
    );

    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange).toHaveBeenCalledWith("delete");
  });

  it("re-translates trigger and option labels on locale switch while preserving selection", async () => {
    const enT = getI18n("en").t;
    const ruT = getI18n("ru").t;
    const onValueChange = jest.fn();

    await render(
      <FormSelectField
        label="Action"
        value="cancel"
        options={STATIC_OPTIONS}
        placeholder="Choose action"
        onValueChange={onValueChange}
      />,
    );

    expect(
      within(screen.getByRole("combobox")).getByText(enT("common.cancel")),
    ).toBeTruthy();

    await fireEvent.press(screen.getByRole("combobox"));

    expect(
      screen.getByRole("option", {
        name: enT("common.cancel"),
        selected: true,
      }),
    ).toBeTruthy();
    expect(
      screen.getByRole("option", { name: enT("common.save") }),
    ).toBeTruthy();
    expect(
      screen.getByRole("option", { name: enT("common.delete") }),
    ).toBeTruthy();

    await act(() => {
      useSettingsStore.getState().setLocale("ru");
    });

    expect(onValueChange).not.toHaveBeenCalled();
    expect(
      within(screen.getByRole("combobox")).getByText(ruT("common.cancel")),
    ).toBeTruthy();
    expect(
      screen.getByRole("option", {
        name: ruT("common.cancel"),
        selected: true,
      }),
    ).toBeTruthy();
    expect(
      screen.getByRole("option", { name: ruT("common.save") }),
    ).toBeTruthy();
    expect(
      screen.getByRole("option", { name: ruT("common.delete") }),
    ).toBeTruthy();

    await fireEvent.press(
      screen.getByRole("option", { name: ruT("common.save") }),
    );

    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange).toHaveBeenCalledWith("save");
  });
});
