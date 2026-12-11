import { useCSSVariable } from "uniwind";

type String = string | undefined;
type Value = string | number | undefined;

const toColor = (value: Value): String =>
  typeof value === "string" ? value : undefined;

interface UseThemeColor {
  (name: string): String;
  (name: string, fallback: string): string;
  <const T extends readonly string[]>(names: T): { [K in keyof T]: String };
}

const useThemeColor = ((
  nameOrNames: string | readonly string[],
  fallback?: string,
): String | String[] => {
  const raw: Value | Value[] = useCSSVariable(nameOrNames as string);
  if (Array.isArray(raw)) return raw.map(toColor);
  const color = toColor(raw);
  return fallback !== undefined ? (color ?? fallback) : color;
}) as UseThemeColor;

export { toColor, useThemeColor };
