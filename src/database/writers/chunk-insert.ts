const MAX_INSERT_CHUNK_SIZE = 50;
const SQLITE_VARIABLE_BUDGET = 900;

// bound batch inserts to stay safely below SQLite's max bind-parameter limit
export const getInsertChunkSize = (columnCount: number): number =>
  Math.max(
    1,
    Math.min(
      MAX_INSERT_CHUNK_SIZE,
      Math.floor(SQLITE_VARIABLE_BUDGET / columnCount),
    ),
  );

export const insertInChunks = async <TRow>(
  rows: readonly TRow[],
  columnCount: number,
  insertChunk: (chunk: TRow[]) => Promise<void>,
): Promise<void> => {
  const chunkSize = getInsertChunkSize(columnCount);
  for (let i = 0; i < rows.length; i += chunkSize) {
    await insertChunk(rows.slice(i, i + chunkSize));
  }
};
