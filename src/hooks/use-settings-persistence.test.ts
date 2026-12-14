import {
  useClearSettingsRecoveryStatus,
  useSettingsRecoveryStatus,
  useSettingsStorageUnavailable,
} from "@/hooks/use-settings-persistence";
import { RECOVERY_STATUS_NONE } from "@/store/constants/persistence";
import type { PersistenceRecoveryStatus } from "@/store/models/persistence";
import { useSettingsStore } from "@/store/settings";
import { act } from "@testing-library/react-native";
import { renderHookWithCount } from "../../tests/utils/render-hook";

describe("useSettingsPersistence hooks", () => {
  it("returns initial values for recoveryStatus, storageUnavailable, and clearRecoveryStatus", async () => {
    const recoveryHook = await renderHookWithCount(useSettingsRecoveryStatus);
    const unavailableHook = await renderHookWithCount(
      useSettingsStorageUnavailable,
    );
    const clearHook = await renderHookWithCount(useClearSettingsRecoveryStatus);

    expect(recoveryHook.getValue()).toEqual(RECOVERY_STATUS_NONE);
    expect(unavailableHook.getValue()).toBe(false);
    expect(clearHook.getValue()).toBe(
      useSettingsStore.getState().clearRecoveryStatus,
    );
  });

  it("isolates persistence selectors from unrelated settings mutations", async () => {
    const recoveryHook = await renderHookWithCount(useSettingsRecoveryStatus);
    const unavailableHook = await renderHookWithCount(
      useSettingsStorageUnavailable,
    );
    const clearHook = await renderHookWithCount(useClearSettingsRecoveryStatus);

    expect(recoveryHook.getRenderCount()).toBe(1);
    expect(unavailableHook.getRenderCount()).toBe(1);
    expect(clearHook.getRenderCount()).toBe(1);

    await act(() => {
      useSettingsStore.getState().setLocale("ru");
      useSettingsStore.getState().setDisplayCurrency("USD");
      useSettingsStore.getState().setFxRate("USD", "RUB", 95);
    });

    expect(recoveryHook.getRenderCount()).toBe(1);
    expect(unavailableHook.getRenderCount()).toBe(1);
    expect(clearHook.getRenderCount()).toBe(1);
  });

  it("reacts to recoveryStatus and storageUnavailable changes and clears recoveryStatus", async () => {
    const recoveryHook = await renderHookWithCount(useSettingsRecoveryStatus);
    const unavailableHook = await renderHookWithCount(
      useSettingsStorageUnavailable,
    );
    const clearHook = await renderHookWithCount(useClearSettingsRecoveryStatus);

    const recoveredStatus: PersistenceRecoveryStatus = {
      kind: "recovered",
      reason: "fx_rates_invalid",
      backupCreated: true,
    };

    await act(() => {
      useSettingsStore.setState({
        recoveryStatus: recoveredStatus,
        storageUnavailable: true,
      });
    });

    expect(recoveryHook.getValue()).toEqual(recoveredStatus);
    expect(recoveryHook.getRenderCount()).toBe(2);
    expect(unavailableHook.getValue()).toBe(true);
    expect(unavailableHook.getRenderCount()).toBe(2);
    expect(clearHook.getRenderCount()).toBe(1);

    await act(() => {
      clearHook.getValue()();
    });

    expect(recoveryHook.getValue()).toEqual(RECOVERY_STATUS_NONE);
    expect(recoveryHook.getRenderCount()).toBe(3);
    expect(unavailableHook.getValue()).toBe(true);
    expect(unavailableHook.getRenderCount()).toBe(2);
    expect(clearHook.getRenderCount()).toBe(1);
  });
});
