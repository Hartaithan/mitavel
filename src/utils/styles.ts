import { cn } from "cn";
import {
  StyleSheet,
  type ImageStyle,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from "react-native";

type NamedStyle = ViewStyle | TextStyle | ImageStyle;

const mergeClassNames = <T extends Partial<Record<keyof T, string>>>(
  base: T,
  overrides?: Partial<T>,
): T => {
  if (!overrides) return base;
  const merged: T = { ...base };
  for (const key of Object.keys(overrides) as (keyof T)[]) {
    const override = overrides[key];
    if (override) merged[key] = cn(base[key], override) as T[keyof T];
  }
  return merged;
};

const mergeStyles = <T extends Partial<Record<keyof T, StyleProp<NamedStyle>>>>(
  base: T,
  overrides?: Partial<T>,
): T => {
  if (!overrides) return base;
  const merged: T = { ...base };
  for (const key of Object.keys(overrides) as (keyof T)[]) {
    const override = overrides[key];
    if (override) {
      merged[key] = (
        base[key] ? StyleSheet.flatten([base[key], override]) : override
      ) as T[keyof T];
    }
  }
  return merged;
};

export { cn, mergeClassNames, mergeStyles };
