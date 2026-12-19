import { useCurrencyActions, useCurrencyConverter } from "@/hooks/use-currency";
import { useSettingsStore } from "@/store/settings";
import { act, cleanup, renderHook } from "@testing-library/react-native";

describe("useCurrencyConverter", () => {
  const initialDisplayCurrency = useSettingsStore.getState().displayCurrency;

  afterEach(() => {
    cleanup();
    const state = useSettingsStore.getState();
    state.resetFxRates();
    state.setDisplayCurrency(initialDisplayCurrency);
  });

  it("keeps the converter reference stable across unrelated re-renders and updates when fxRates change", async () => {
    const converterHook = await renderHook(() => useCurrencyConverter());
    const actionsHook = await renderHook(() => useCurrencyActions());

    const initialConverter = converterHook.result.current;
    expect(initialConverter.convert(100, "USD", "RUB")).toBe(
      useSettingsStore.getState().fxRates.rates.RUB * 100,
    );

    await act(() => {
      actionsHook.result.current.setDisplayCurrency("USD");
    });

    await converterHook.rerender({});
    expect(converterHook.result.current).toBe(initialConverter);

    await act(() => {
      actionsHook.result.current.setFxRate("USD", "RUB", 95);
    });

    expect(converterHook.result.current).not.toBe(initialConverter);
    expect(converterHook.result.current.convert(100, "USD", "RUB")).toBe(9_500);
  });
});
