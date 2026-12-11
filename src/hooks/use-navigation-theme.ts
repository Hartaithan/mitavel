import { useThemeColor } from "@/hooks/use-theme-color";
import { DarkTheme, type Theme } from "expo-router";

const THEME_VARIABLES = [
  "--color-primary",
  "--color-background",
  "--color-card",
  "--color-foreground",
  "--color-border",
  "--color-destructive",
] as const;

const useNavigationTheme = (): Theme => {
  const [primary, background, card, text, border, notification] =
    useThemeColor(THEME_VARIABLES);
  return {
    ...DarkTheme,
    colors: {
      primary: primary ?? DarkTheme.colors.primary,
      background: background ?? DarkTheme.colors.background,
      card: card ?? DarkTheme.colors.card,
      text: text ?? DarkTheme.colors.text,
      border: border ?? DarkTheme.colors.border,
      notification: notification ?? DarkTheme.colors.notification,
    },
  };
};

export { useNavigationTheme };
