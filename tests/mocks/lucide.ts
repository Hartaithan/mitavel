const NullIcon = (): null => null;

export const createLucideIconsMock = (): Record<string, unknown> =>
  new Proxy(
    { __esModule: true },
    {
      get: (target, prop) => {
        if (prop in target) return target[prop as keyof typeof target];
        if (typeof prop === "symbol" || prop === "then") return undefined;
        return NullIcon;
      },
    },
  );
