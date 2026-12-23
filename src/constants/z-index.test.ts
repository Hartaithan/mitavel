/// <reference types="node" />
import { readFileSync } from "fs";
import path from "path";
import { cwd } from "process";
import { Z_INDEX } from "./z-index";

const GLOBAL_CSS_PATH = path.resolve(cwd(), "src/global.css");

const parseZIndexClassValue = (className: string): number => {
  const bracketMatch = /^z-\[(\d+)\]$/.exec(className);
  if (bracketMatch) return Number(bracketMatch[1]);
  const bareMatch = /^z-(\d+)$/.exec(className);
  if (bareMatch) return Number(bareMatch[1]);
  throw new Error(`Unsupported Z_INDEX class: ${className}`);
};

describe("Z_INDEX SSOT", () => {
  it("preserves deterministic layer ordering", () => {
    const modal = parseZIndexClassValue(Z_INDEX.modal);
    const select = parseZIndexClassValue(Z_INDEX.select);
    const popover = parseZIndexClassValue(Z_INDEX.popover);
    const alert = parseZIndexClassValue(Z_INDEX.alert);
    const toast = parseZIndexClassValue(Z_INDEX.toast);

    expect(modal).toBeLessThan(select);
    expect(select).toBeLessThan(popover);
    expect(popover).toBeLessThan(alert);
    expect(alert).toBeLessThan(toast);
  });

  it("matches Radix popper wrapper z-index in src/global.css", () => {
    const css = readFileSync(GLOBAL_CSS_PATH, "utf8");
    const match =
      /\[data-radix-popper-content-wrapper\]\s*\{[^}]*z-index:\s*(\d+)/.exec(
        css,
      );

    expect(match).not.toBeNull();
    expect(Number(match?.[1])).toBe(parseZIndexClassValue(Z_INDEX.popover));
  });
});
