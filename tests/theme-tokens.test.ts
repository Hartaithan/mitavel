/// <reference types="node" />
import { APP_FONT_TOKENS } from "@/constants/fonts";
import { existsSync, readFileSync } from "fs";
import path from "path";
import { cwd } from "process";

const tokensPath = path.resolve(cwd(), "design/tokens.css");
const globalCssPath = path.resolve(cwd(), "src/global.css");
const duplicateThemePath = path.resolve(cwd(), "src/constants/theme.ts");

const extractRootBlock = (css: string): string => {
  const match = css.match(/:root\s*\{([\s\S]*?)\}/);
  return match?.[1] ?? "";
};

const extractThemeStaticBlock = (css: string): string => {
  const match = css.match(/@theme\s+static\s*\{([\s\S]*?)\}/);
  return match?.[1] ?? "";
};

const extractTokenNames = (block: string): string[] => {
  const matches = block.matchAll(/--token-([a-z0-9-]+)\s*:/g);
  return Array.from(matches, (match) => match[1]);
};

const extractReferencedTokens = (css: string): string[] => {
  const matches = css.matchAll(/var\(--token-([a-z0-9-]+)\)/g);
  return Array.from(matches, (match) => match[1]);
};

const extractFontVars = (block: string): string[] => {
  const matches = block.matchAll(/(--font-[a-z0-9-]+)\s*:/g);
  return Array.from(matches, (match) => match[1]);
};

const buildWebFontPattern = (
  cssVar: string,
  faces: readonly string[],
): RegExp => {
  const quotedFaces = faces.map((face) => `["']${face}["']`).join("\\s*,\\s*");
  return new RegExp(`${cssVar}\\s*:\\s*${quotedFaces}[^;]*sans-serif\\s*;`);
};

const TOKEN_NAMESPACE_PREFIX: Readonly<Record<string, string>> = {
  radius: "",
};

const getThemeVariableName = (tokenName: string): string => {
  const namespace = tokenName.split("-")[0];
  const prefix = TOKEN_NAMESPACE_PREFIX[namespace] ?? "color-";
  return `--${prefix}${tokenName}`;
};

const LIGHT_THEME_PATTERNS = [
  /prefers-color-scheme/i,
  /\[data-theme\s*=\s*["']?light["']?\]/i,
  /\.light\b/i,
  /@variant\s+light\b/i,
];

describe("design/tokens.css and src/global.css single-source token invariants", () => {
  const tokensCss = readFileSync(tokensPath, "utf8");
  const globalCss = readFileSync(globalCssPath, "utf8");

  it("defines dark-only :root --token-* variables in design/tokens.css without directives", () => {
    const rootBlock = extractRootBlock(tokensCss);
    const tokenNames = extractTokenNames(rootBlock);

    expect(tokenNames.length).toBeGreaterThan(0);
    expect(new Set(tokenNames).size).toBe(tokenNames.length);
    expect(tokensCss).not.toMatch(/@import\b/i);
    expect(tokensCss).not.toMatch(/@theme\b/i);
    expect(tokensCss).not.toMatch(/@variant\b/i);

    LIGHT_THEME_PATTERNS.forEach((pattern) => {
      expect(tokensCss).not.toMatch(pattern);
    });
  });

  it("imports ../design/tokens.css and declares @theme static without light-theme overrides", () => {
    expect(globalCss).toMatch(
      /@import\s+["']\.\.\/design\/tokens\.css["']\s*;/,
    );

    const themeStaticBlock = extractThemeStaticBlock(globalCss);
    expect(themeStaticBlock.length).toBeGreaterThan(0);

    LIGHT_THEME_PATTERNS.forEach((pattern) => {
      expect(globalCss).not.toMatch(pattern);
    });
  });

  it("maps every --token-* between design/tokens.css and src/global.css with zero hardcoded colors", () => {
    const definedTokens = extractTokenNames(extractRootBlock(tokensCss));
    const themeStaticBlock = extractThemeStaticBlock(globalCss);
    const referencedTokens = extractReferencedTokens(globalCss);

    expect(referencedTokens.length).toBeGreaterThan(0);
    referencedTokens.forEach((name) => {
      expect(definedTokens).toContain(name);
    });

    definedTokens.forEach((name) => {
      const themeVar = getThemeVariableName(name);
      const mappingPattern = new RegExp(
        `${themeVar}\\s*:\\s*var\\(--token-${name}\\)\\s*;`,
      );
      expect(themeStaticBlock).toMatch(mappingPattern);
    });

    expect(themeStaticBlock).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(themeStaticBlock).not.toMatch(/\b(?:rgba?|hsla?|oklch)\s*\(/i);
  });

  it("maps every font in APP_FONT_TOKENS between @theme static and web-only fallbacks with full parity", () => {
    const themeStaticBlock = extractThemeStaticBlock(globalCss);
    const webVariantMatch = globalCss.match(
      /:root\s*\{\s*@variant\s+web\s*\{([\s\S]*?)\}\s*\}/,
    );
    const webBlock = webVariantMatch?.[1] ?? "";
    expect(webBlock.length).toBeGreaterThan(0);

    const expectedCssVars = APP_FONT_TOKENS.map((token) => token.cssVar);
    expect(extractFontVars(themeStaticBlock)).toEqual(expectedCssVars);
    expect(extractFontVars(webBlock)).toEqual(expectedCssVars);

    APP_FONT_TOKENS.forEach((token) => {
      const nativePattern = new RegExp(
        `${token.cssVar}\\s*:\\s*["']${token.face}["']\\s*;`,
      );
      expect(themeStaticBlock).toMatch(nativePattern);

      const webPattern = buildWebFontPattern(token.cssVar, [
        token.face,
        ...token.webFallbackFaces,
      ]);
      expect(webBlock).toMatch(webPattern);
    });
  });

  it("does not duplicate theme colors in src/constants/theme.ts", () => {
    expect(existsSync(duplicateThemePath)).toBe(false);
  });
});
