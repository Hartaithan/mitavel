import { renderHook } from "@testing-library/react-native";

export interface HookRenderResult<T> {
  readonly getValue: () => T;
  readonly getRenderCount: () => number;
  readonly unmount: () => Promise<void>;
}

export const renderHookWithCount = async <T>(
  useHook: () => T,
): Promise<HookRenderResult<T>> => {
  let renderCount = 0;
  const { result, unmount } = await renderHook(() => {
    renderCount += 1;
    return useHook();
  });

  return {
    getValue: () => result.current,
    getRenderCount: () => renderCount,
    unmount,
  };
};
