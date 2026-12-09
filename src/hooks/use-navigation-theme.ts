import { DarkTheme, type Theme } from "expo-router";
import { type ColorValue } from "react-native";
import { useCSSVariable } from "uniwind";

const THEME_VARIABLES = [
  "--color-primary",
  "--color-background",
  "--color-card",
  "--color-foreground",
  "--color-border",
  "--color-destructive",
];

const toColor = (
  value: string | number | undefined,
  fallback: ColorValue,
): ColorValue => (typeof value === "string" ? value : fallback);

const useNavigationTheme = (): Theme => {
  const [primary, background, card, text, border, notification] =
    useCSSVariable(THEME_VARIABLES);
  return {
    ...DarkTheme,
    colors: {
      primary: toColor(primary, DarkTheme.colors.primary),
      background: toColor(background, DarkTheme.colors.background),
      card: toColor(card, DarkTheme.colors.card),
      text: toColor(text, DarkTheme.colors.text),
      border: toColor(border, DarkTheme.colors.border),
      notification: toColor(notification, DarkTheme.colors.notification),
    },
  };
};

export { useNavigationTheme };
