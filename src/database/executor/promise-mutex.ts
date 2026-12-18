export interface PromiseMutex {
  readonly runExclusive: <T>(task: () => Promise<T>) => Promise<T>;
}

interface InternalMutexState {
  tail: Promise<void>;
}

export const createPromiseMutex = (): PromiseMutex => {
  const state: InternalMutexState = { tail: Promise.resolve() };
  return {
    runExclusive: <T>(task: () => Promise<T>): Promise<T> => {
      const result = state.tail.then(task, task);
      state.tail = result.then(
        () => undefined,
        () => undefined,
      );
      return result;
    },
  };
};
