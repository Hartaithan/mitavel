import { registerAndroidBackHandler } from "@/utils/android-back-stack";
import * as React from "react";
import { Platform } from "react-native";

export const useAndroidBackHandler = (
  enabled: boolean,
  onDismiss: () => void,
): void => {
  const invokeDismiss = React.useEffectEvent(onDismiss);

  React.useEffect(() => {
    if (Platform.OS !== "android" || !enabled) return;
    return registerAndroidBackHandler(() => {
      invokeDismiss();
    });
  }, [enabled]);
};
