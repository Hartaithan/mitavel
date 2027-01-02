/// <reference types="node" />

import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";

const STATEMENT_BREAKPOINT = "--> statement-breakpoint";
const OUTPUT_PATH = path.resolve(
  process.cwd(),
  "src/database/schema/generated-ddl.ts",
);

interface DrizzleKitPackageJson {
  readonly bin?: string | Readonly<Record<string, string>>;
}

const resolveDrizzleKitBin = (): string => {
  const pkgDir = path.resolve(process.cwd(), "node_modules/drizzle-kit");
  const pkgJson = JSON.parse(
    readFileSync(path.join(pkgDir, "package.json"), "utf8"),
  ) as DrizzleKitPackageJson;
  const binEntry =
    typeof pkgJson.bin === "string"
      ? pkgJson.bin
      : pkgJson.bin?.["drizzle-kit"];
  if (!binEntry) {
    throw new Error(
      "Unable to resolve drizzle-kit CLI entry from package.json",
    );
  }
  return path.resolve(pkgDir, binEntry);
};

const stripBreakpoints = (rawSql: string): string =>
  rawSql
    .split(/\r?\n/)
    .filter((line) => line.trim() !== STATEMENT_BREAKPOINT)
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

const formatSqlForTemplateLiteral = (ddlSql: string): string =>
  ddlSql
    .split("\n")
    .map((line) => line.replace(/^\t/, "  ").replace(/`/g, '"'))
    .join("\n")
    .replace(/\\/g, "\\\\")
    .replace(/\$\{/g, "\\${");

const formatGeneratedModule = (ddlSql: string): string =>
  `export const READ_MODEL_SCHEMA_SQL = \`\n${formatSqlForTemplateLiteral(ddlSql)}\n\`.trimStart();\n`;

const main = (): void => {
  const drizzleKitBin = resolveDrizzleKitBin();
  const rawSql = execFileSync(
    process.execPath,
    [drizzleKitBin, "export", "--config", "drizzle.config.ts"],
    { encoding: "utf8" },
  );
  const cleanedSql = stripBreakpoints(rawSql);
  if (cleanedSql.length === 0) {
    throw new Error("drizzle-kit export produced empty SQL DDL");
  }
  writeFileSync(OUTPUT_PATH, formatGeneratedModule(cleanedSql), "utf8");
};

main();
