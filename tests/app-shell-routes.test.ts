/// <reference types="node" />
import {
  APP_NAV_ITEMS,
  type AppNavHref,
} from "@/features/app-shell/constants/navigation";
import { en } from "@/i18n/locales/en";
import { ru } from "@/i18n/locales/ru";
import type { TranslationKey } from "@/i18n/models/translation";
import { createTranslator } from "@/i18n/translator";
import { existsSync, readdirSync } from "fs";
import path from "path";
import { cwd } from "process";

const appDir = path.resolve(cwd(), "src/app");
const tabsDir = path.resolve(appDir, "(tabs)");

const hrefToTabFilename = (href: AppNavHref): string => {
  if (href === "/") return "index.tsx";
  return `${href.slice(1)}.tsx`;
};

const collectLeafKeys = (
  record: Record<string, unknown>,
  prefix: string,
): string[] => {
  return Object.entries(record)
    .flatMap(([key, value]) => {
      const fullKey = `${prefix}.${key}`;

      if (typeof value === "string") {
        return [fullKey];
      }

      if (
        value !== null &&
        typeof value === "object" &&
        !Array.isArray(value)
      ) {
        return collectLeafKeys(value as Record<string, unknown>, fullKey);
      }

      throw new Error(`Invalid translation value: ${fullKey}`);
    })
    .sort();
};

describe("app-shell Expo Router route structure", () => {
  it("contains required root, tabs layout, and not-found files without conflicting root index", () => {
    expect(existsSync(path.join(appDir, "_layout.tsx"))).toBe(true);
    expect(existsSync(path.join(appDir, "+not-found.tsx"))).toBe(true);
    expect(existsSync(path.join(tabsDir, "_layout.tsx"))).toBe(true);
    expect(existsSync(path.join(appDir, "index.tsx"))).toBe(false);
  });

  it.each(APP_NAV_ITEMS)("maps $href to an existing tab route file", (item) => {
    const filename = hrefToTabFilename(item.href);
    expect(existsSync(path.join(tabsDir, filename))).toBe(true);
  });

  it("contains exact expected .tsx files inside src/app/(tabs)", () => {
    const tabFiles = readdirSync(tabsDir)
      .filter((file) => file.endsWith(".tsx"))
      .sort();

    expect(tabFiles).toEqual([
      "_layout.tsx",
      "index.tsx",
      "maturities.tsx",
      "portfolio.tsx",
      "settings.tsx",
    ]);
  });
});

describe("app-shell i18n coverage", () => {
  it("has matching nav, shell, and notFound leaf keys in en and ru", () => {
    const sections = ["nav", "shell", "notFound"] as const;

    for (const section of sections) {
      const enKeys = collectLeafKeys(
        en[section] as Record<string, unknown>,
        section,
      );
      const ruKeys = collectLeafKeys(
        ru[section] as Record<string, unknown>,
        section,
      );

      expect(enKeys.length).toBeGreaterThan(0);
      expect(ruKeys).toEqual(enKeys);
    }
  });

  it("resolves all navigation, shell, and notFound keys to non-empty strings in en and ru", () => {
    const tEn = createTranslator("en");
    const tRu = createTranslator("ru");

    type AppShellTranslationKey = Extract<
      TranslationKey,
      `nav.${string}` | `shell.${string}` | `notFound.${string}`
    >;

    const sectionKeys = (["nav", "shell", "notFound"] as const).flatMap(
      (section) =>
        collectLeafKeys(
          en[section] as Record<string, unknown>,
          section,
        ) as AppShellTranslationKey[],
    );

    const allKeys = new Set<AppShellTranslationKey>([
      ...APP_NAV_ITEMS.map((item) => item.labelKey),
      ...sectionKeys,
    ]);

    for (const key of allKeys) {
      expect(tEn(key).trim().length).toBeGreaterThan(0);
      expect(tRu(key).trim().length).toBeGreaterThan(0);
    }
  });
});
