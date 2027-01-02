import { CancelledError } from "@tanstack/react-query";

const NON_RECOVERABLE_MESSAGE_PATTERN =
  /abort|cancel|not initialized|invalid|unknown instrument|unknown cash-flow|out of range/i;

// classify query errors so cancellations and parameter mistakes never trigger database recreation
export const isRecoverableSqliteError = (error: unknown): boolean => {
  if (error === undefined || error === null) return true;
  if (error instanceof CancelledError) return false;
  if (error instanceof RangeError || error instanceof TypeError) return false;
  if (error instanceof Error) {
    if (error.name === "AbortError" || error.name === "CancelledError") {
      return false;
    }
    if (NON_RECOVERABLE_MESSAGE_PATTERN.test(error.message)) {
      return false;
    }
  }
  return true;
};
