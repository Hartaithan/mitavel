import { flushPortfolioPersistence } from "@/store/portfolio";
import { useEffect } from "react";
import { AppState, Platform } from "react-native";

// flush debounced draft persistence when the web tab hides or unloads
const bindWebPersistenceFlush = (): (() => void) => {
  const handleVisibilityChange = (): void => {
    if (document.visibilityState === "hidden") flushPortfolioPersistence();
  };
  const handlePageHide = (): void => {
    flushPortfolioPersistence();
  };
  if (typeof document !== "undefined") {
    document.addEventListener("visibilitychange", handleVisibilityChange);
  }
  if (typeof window !== "undefined") {
    window.addEventListener("pagehide", handlePageHide);
  }
  return () => {
    if (typeof document !== "undefined") {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    }
    if (typeof window !== "undefined") {
      window.removeEventListener("pagehide", handlePageHide);
    }
  };
};

// flush debounced draft persistence when the native app leaves active state
const bindNativePersistenceFlush = (): (() => void) => {
  const subscription = AppState.addEventListener("change", (nextState) => {
    if (nextState !== "active") flushPortfolioPersistence();
  });
  return () => subscription.remove();
};

const bindPersistenceFlush = (): (() => void) =>
  Platform.OS === "web"
    ? bindWebPersistenceFlush()
    : bindNativePersistenceFlush();

// attach platform lifecycle listeners that flush pending portfolio writes
export const usePersistenceFlush = (): void => {
  useEffect(bindPersistenceFlush, []);
};
