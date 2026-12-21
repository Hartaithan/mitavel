import { openReadModelExecutor } from "@/database/executor/open-executor.web";

describe("openReadModelExecutor (web)", () => {
  it("opens isolated in-memory sql.js executors with foreign keys enabled and no warnings", async () => {
    const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});
    const first = await openReadModelExecutor();
    const second = await openReadModelExecutor();

    try {
      expect(warnSpy).not.toHaveBeenCalled();

      const fkRow = await first.get("PRAGMA foreign_keys;");
      expect(fkRow).toEqual([1]);

      await first.exec("CREATE TABLE items (id INTEGER PRIMARY KEY);");
      await first.run("INSERT INTO items (id) VALUES (?);", [42]);

      const firstRows = await first.all("SELECT id FROM items;");
      expect(firstRows).toEqual([[42]]);

      await expect(second.all("SELECT id FROM items;")).rejects.toThrow();
    } finally {
      warnSpy.mockRestore();
      await first.close();
      await second.close();
    }
  });
});
