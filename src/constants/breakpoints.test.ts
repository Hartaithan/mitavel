import {
  COMPACT_BREAKPOINT,
  DESKTOP_BREAKPOINT,
  TABLET_BREAKPOINT,
  WIDE_DESKTOP_BREAKPOINT,
} from "@/constants/breakpoints";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const readGlobalCss = (): string =>
  readFileSync(resolve(__dirname, "../global.css"), "utf8");

const extractThemeStaticBlock = (css: string): string => {
  const match = /@theme\s+static\s*\{([\s\S]*?)\}/.exec(css);
  if (!match) {
    throw new Error("Missing @theme static block in src/global.css");
  }
  return match[1];
};

const readBreakpointPx = (themeBlock: string, name: string): number => {
  const pattern = new RegExp(`--breakpoint-${name}\\s*:\\s*(\\d+)px\\s*;`);
  const match = pattern.exec(themeBlock);
  if (!match) {
    throw new Error(`Missing --breakpoint-${name} px token in @theme static`);
  }
  return Number(match[1]);
};

describe("breakpoints SSOT", () => {
  it("matches CSS @theme static px tokens in src/global.css", () => {
    const themeBlock = extractThemeStaticBlock(readGlobalCss());

    expect(readBreakpointPx(themeBlock, "sm")).toBe(COMPACT_BREAKPOINT);
    expect(readBreakpointPx(themeBlock, "md")).toBe(TABLET_BREAKPOINT);
    expect(readBreakpointPx(themeBlock, "lg")).toBe(DESKTOP_BREAKPOINT);
    expect(readBreakpointPx(themeBlock, "xl")).toBe(WIDE_DESKTOP_BREAKPOINT);
  });
});
