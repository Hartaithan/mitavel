import { FormSegmentedField } from "@/features/form/components/form-segmented-field";
import type { FormError } from "@/features/form/models/form";
import { formatFormError } from "@/features/form/utils/form-error";
import {
  createSelectOptions,
  createStaticSelectOptions,
} from "@/features/form/utils/select-options";
import { getI18n } from "@/i18n/i18n";
import type { StaticTranslationKey } from "@/i18n/models/translation";
import { useSettingsStore } from "@/store/settings";
import { Text } from "@/ui/text";
import { act, fireEvent, render, screen } from "@testing-library/react-native";

type ActionOptionValue = "save" | "cancel" | "delete";
type CurrencyOptionValue = "RUB" | "USD";

const ACTION_KEY_MAP: Readonly<
  Record<ActionOptionValue, StaticTranslationKey>
> = {
  save: "common.save",
  cancel: "common.cancel",
  delete: "common.delete",
};

const STATIC_OPTIONS = createStaticSelectOptions(ACTION_KEY_MAP);
const PRELABELED_OPTIONS = createSelectOptions<CurrencyOptionValue>([
  { value: "RUB", label: "RUB" },
  { value: "USD", label: "USD" },
]);

describe("FormSegmentedField", () => {
  it("renders static keyed options and emits typed values on selection", async () => {
    const enT = getI18n("en").t;
    const onValueChange = jest.fn<void, [ActionOptionValue]>();

    await render(
      <FormSegmentedField
        label="Action"
        value="save"
        options={STATIC_OPTIONS}
        onValueChange={onValueChange}
      />,
    );

    expect(screen.getByText("Action")).toBeTruthy();
    expect(
      screen.getByRole("radio", { name: enT("common.save"), checked: true }),
    ).toBeTruthy();
    expect(
      screen.getByRole("radio", { name: enT("common.cancel"), checked: false }),
    ).toBeTruthy();

    await fireEvent.press(
      screen.getByRole("radio", { name: enT("common.save") }),
    );
    expect(onValueChange).not.toHaveBeenCalled();

    await fireEvent.press(
      screen.getByRole("radio", { name: enT("common.delete") }),
    );
    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange).toHaveBeenCalledWith("delete");
  });

  it("renders pre-labeled options and emits typed values on selection", async () => {
    const onValueChange = jest.fn<void, [CurrencyOptionValue]>();

    await render(
      <FormSegmentedField
        label="Currency"
        value="RUB"
        options={PRELABELED_OPTIONS}
        onValueChange={onValueChange}
      />,
    );

    expect(
      screen.getByRole("radio", { name: "RUB", checked: true }),
    ).toBeTruthy();
    expect(
      screen.getByRole("radio", { name: "USD", checked: false }),
    ).toBeTruthy();

    await fireEvent.press(screen.getByRole("radio", { name: "USD" }));
    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange).toHaveBeenCalledWith("USD");
  });

  it("re-translates static option labels on locale switch while preserving selected value", async () => {
    const enT = getI18n("en").t;
    const ruT = getI18n("ru").t;
    const onValueChange = jest.fn<void, [ActionOptionValue]>();

    await render(
      <FormSegmentedField
        label="Action"
        value="cancel"
        options={STATIC_OPTIONS}
        onValueChange={onValueChange}
      />,
    );

    expect(
      screen.getByRole("radio", { name: enT("common.cancel"), checked: true }),
    ).toBeTruthy();

    await act(() => {
      useSettingsStore.getState().setLocale("ru");
    });

    expect(onValueChange).not.toHaveBeenCalled();
    expect(
      screen.getByRole("radio", { name: ruT("common.cancel"), checked: true }),
    ).toBeTruthy();
    expect(
      screen.getByRole("radio", { name: ruT("common.save"), checked: false }),
    ).toBeTruthy();
    expect(
      screen.getByRole("radio", { name: ruT("common.delete"), checked: false }),
    ).toBeTruthy();

    await fireEvent.press(
      screen.getByRole("radio", { name: ruT("common.save") }),
    );
    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange).toHaveBeenCalledWith("save");
  });

  it("renders optional headerRight alongside the field label", async () => {
    await render(
      <FormSegmentedField
        label="Instrument type"
        value="RUB"
        options={PRELABELED_OPTIONS}
        onValueChange={jest.fn()}
        headerRight={<Text>Planned</Text>}
      />,
    );

    expect(screen.getByText("Instrument type")).toBeTruthy();
    expect(screen.getByText("Planned")).toBeTruthy();
  });

  it("renders a localized error alert when error is provided", async () => {
    const error: FormError = {
      key: "portfolio.validation.anchorAfterCalculationDate",
      params: { date: "2026-03-15" },
    };

    await render(
      <FormSegmentedField
        label="Currency"
        value="RUB"
        options={PRELABELED_OPTIONS}
        onValueChange={jest.fn()}
        error={error}
      />,
    );

    expect(screen.getByRole("alert")).toHaveTextContent(
      formatFormError(getI18n("en"), error),
    );
  });

  it("does not render an error alert when error is undefined", async () => {
    await render(
      <FormSegmentedField
        label="Currency"
        value="RUB"
        options={PRELABELED_OPTIONS}
        onValueChange={jest.fn()}
      />,
    );

    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("blocks selection changes when disabled", async () => {
    const onValueChange = jest.fn<void, [CurrencyOptionValue]>();

    await render(
      <FormSegmentedField
        label="Currency"
        value="RUB"
        options={PRELABELED_OPTIONS}
        onValueChange={onValueChange}
        disabled={true}
      />,
    );

    await fireEvent.press(screen.getByRole("radio", { name: "USD" }));
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("applies semantic direction cues, reduced-motion classes, and negative border when invalid", async () => {
    const onValueChange = jest.fn<void, [CurrencyOptionValue]>();

    await render(
      <FormSegmentedField
        label="Direction"
        value="RUB"
        options={PRELABELED_OPTIONS}
        itemTones={{ RUB: "positive", USD: "negative" }}
        disabled={true}
        error={{
          key: "portfolio.validation.anchorAfterCalculationDate",
          params: { date: "2026-03-15" },
        }}
        onValueChange={onValueChange}
      />,
    );

    const activeItem = screen.getByRole("radio", {
      name: "RUB",
      checked: true,
    });
    expect(String(activeItem.props.className)).toContain("bg-positive");
    expect(String(activeItem.props.className)).toContain("opacity-50");
    expect(String(activeItem.props.className)).toContain(
      "web:motion-reduce:transition-none",
    );
    expect(screen.getByRole("alert")).toBeTruthy();

    await fireEvent.press(screen.getByRole("radio", { name: "USD" }));
    expect(onValueChange).not.toHaveBeenCalled();
  });
});
