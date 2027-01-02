import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";

import { createBetterSqlite3Executor } from "@/database/executor/better-sqlite3";
import {
  ensureReadModelSchema,
  READ_MODEL_SCHEMA_VERSION,
} from "@/database/lifecycle";
import { createSqliteReadModelRepository } from "@/database/repository";
import {
  CANONICAL_DISPLAY_CURRENCY,
  CANONICAL_FX_RATES,
} from "../../../tests/fixtures/canonical-portfolio";

describe("createBetterSqlite3Executor file reopen semantics", () => {
  const tempDirs: string[] = [];

  const createTempDbPath = (): string => {
    const dir = mkdtempSync(path.join(os.tmpdir(), "mitavel-sqlite-reopen-"));
    tempDirs.push(dir);
    return path.join(dir, "read-model.db");
  };

  afterEach(() => {
    while (tempDirs.length > 0) {
      const dir = tempDirs.pop();
      if (dir !== undefined) {
        rmSync(dir, { recursive: true, force: true });
      }
    }
  });

  it("persists schema version and rows across close/reopen with PRAGMA foreign_keys ON", async () => {
    const dbPath = createTempDbPath();

    const firstExecutor = createBetterSqlite3Executor(dbPath);
    try {
      const fkRow = await firstExecutor.get("PRAGMA foreign_keys");
      expect(fkRow?.[0]).toBe(1);

      const initResult = await ensureReadModelSchema(firstExecutor);
      expect(initResult).toEqual({ needsRebuild: true });

      const repo = createSqliteReadModelRepository(firstExecutor);
      await repo.upsertFxRates({
        displayCurrency: CANONICAL_DISPLAY_CURRENCY,
        fxRates: CANONICAL_FX_RATES,
      });
    } finally {
      await firstExecutor.close();
    }

    const reopenedExecutor = createBetterSqlite3Executor(dbPath);
    try {
      const fkRow = await reopenedExecutor.get("PRAGMA foreign_keys");
      expect(fkRow?.[0]).toBe(1);

      const versionRow = await reopenedExecutor.get("PRAGMA user_version");
      expect(versionRow?.[0]).toBe(READ_MODEL_SCHEMA_VERSION);

      const reopenInit = await ensureReadModelSchema(reopenedExecutor);
      expect(reopenInit).toEqual({ needsRebuild: false });

      const fxMetaRow = await reopenedExecutor.get(
        "SELECT display_currency FROM fx_meta WHERE id = 1",
      );
      expect(fxMetaRow?.[0]).toBe(CANONICAL_DISPLAY_CURRENCY);
    } finally {
      await reopenedExecutor.close();
    }
  });

  it("triggers rebuild on reopen when PRAGMA user_version mismatches", async () => {
    const dbPath = createTempDbPath();

    const firstExecutor = createBetterSqlite3Executor(dbPath);
    try {
      await ensureReadModelSchema(firstExecutor);
      const repo = createSqliteReadModelRepository(firstExecutor);
      await repo.upsertFxRates({
        displayCurrency: CANONICAL_DISPLAY_CURRENCY,
        fxRates: CANONICAL_FX_RATES,
      });
      await firstExecutor.exec("PRAGMA user_version = 999;");
    } finally {
      await firstExecutor.close();
    }

    const reopenedExecutor = createBetterSqlite3Executor(dbPath);
    try {
      const reopenInit = await ensureReadModelSchema(reopenedExecutor);
      expect(reopenInit).toEqual({ needsRebuild: true });

      const versionRow = await reopenedExecutor.get("PRAGMA user_version");
      expect(versionRow?.[0]).toBe(READ_MODEL_SCHEMA_VERSION);

      const fxMetaRow = await reopenedExecutor.get(
        "SELECT display_currency FROM fx_meta WHERE id = 1",
      );
      expect(fxMetaRow).toBeUndefined();
    } finally {
      await reopenedExecutor.close();
    }
  });

  it("rolls back failed transactions without persisting partial writes across reopen", async () => {
    const dbPath = createTempDbPath();

    const firstExecutor = createBetterSqlite3Executor(dbPath);
    try {
      await ensureReadModelSchema(firstExecutor);
      const repo = createSqliteReadModelRepository(firstExecutor);
      await repo.upsertFxRates({
        displayCurrency: "RUB",
        fxRates: CANONICAL_FX_RATES,
      });

      await expect(
        firstExecutor.withExclusiveTransactionAsync(async (txn) => {
          await txn.run(
            "UPDATE fx_meta SET display_currency = ? WHERE id = 1",
            ["USD"],
          );
          throw new Error("simulated transaction abort");
        }),
      ).rejects.toThrow("simulated transaction abort");
    } finally {
      await firstExecutor.close();
    }

    const reopenedExecutor = createBetterSqlite3Executor(dbPath);
    try {
      const fxMetaRow = await reopenedExecutor.get(
        "SELECT display_currency FROM fx_meta WHERE id = 1",
      );
      expect(fxMetaRow?.[0]).toBe("RUB");
    } finally {
      await reopenedExecutor.close();
    }
  });
});
