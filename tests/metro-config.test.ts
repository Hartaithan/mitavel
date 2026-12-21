/// <reference types="node" />
import { createRequire } from "module";
import path from "path";
import { cwd } from "process";

const loadModule = createRequire(
  path.resolve(cwd(), "tests/metro-config.test.ts"),
);

interface MockResponse {
  headersSent: boolean;
  readonly headers: Record<string, string>;
  setHeader: (key: string, value: string) => void;
}

type MockNext = (err?: unknown) => void;
type MockMiddleware = (
  req: Record<string, unknown>,
  res: MockResponse,
  next: MockNext,
) => unknown;

interface MinimalMetroConfig {
  readonly resolver?: { readonly assetExts?: readonly string[] };
  readonly server?: {
    readonly enhanceMiddleware?: (
      middleware: MockMiddleware,
      metroServer: Record<string, unknown>,
    ) => MockMiddleware;
  };
}

type MetroEnhancer =
  ((config: MinimalMetroConfig) => MinimalMetroConfig) | false | null;

type MiddlewareEntry = MockMiddleware | false | null | undefined;

interface MetroMiddlewareModule {
  readonly composeMetroConfig: (
    baseConfig: MinimalMetroConfig,
    ...enhancers: readonly MetroEnhancer[]
  ) => MinimalMetroConfig;
  readonly composeServerMiddlewares: (
    config: MinimalMetroConfig,
    middlewares?: readonly MiddlewareEntry[],
  ) => MinimalMetroConfig;
}

interface SqliteWebModule {
  readonly withSqliteWebConfig: (
    config: MinimalMetroConfig,
  ) => MinimalMetroConfig;
}

const middlewareModule = loadModule(
  "../config/metro/middleware",
) as MetroMiddlewareModule;
const sqliteWebModule = loadModule(
  "../config/metro/sqlite-web",
) as SqliteWebModule;

const createMockResponse = (headersSent = false): MockResponse => {
  const headers: Record<string, string> = {};
  return {
    headersSent,
    headers,
    setHeader: (key, value) => {
      headers[key] = value;
    },
  };
};

describe("Metro config composition and SQLite web config", () => {
  it("preserves FIFO middleware order across repeated composeServerMiddlewares calls", () => {
    const order: string[] = [];

    const config = middlewareModule.composeMetroConfig(
      {},
      (c) =>
        middlewareModule.composeServerMiddlewares(c, [
          (_req, _res, next) => {
            order.push("A");
            next();
          },
          false,
          (_req, _res, next) => {
            order.push("B");
            next();
          },
        ]),
      (c) =>
        middlewareModule.composeServerMiddlewares(c, [
          (_req, _res, next) => {
            order.push("C");
            next();
          },
        ]),
    );

    const handler = config.server?.enhanceMiddleware?.((_req, _res, next) => {
      order.push("base");
      next();
    }, {});

    const done = jest.fn();
    handler?.({}, createMockResponse(), done);

    expect(order).toEqual(["A", "B", "C", "base"]);
    expect(done).toHaveBeenCalledTimes(1);
  });

  it("propagates next(err), sync throws, async rejections, and double next() calls", async () => {
    const boom = new Error("boom");

    const errorConfig = middlewareModule.composeServerMiddlewares({}, [
      (_req, _res, next) => next(boom),
      (_req, _res, _next) => {
        throw new Error("should not run");
      },
    ]);
    const onNextErr = jest.fn();
    errorConfig.server?.enhanceMiddleware?.(jest.fn(), {})(
      {},
      createMockResponse(),
      onNextErr,
    );
    expect(onNextErr).toHaveBeenCalledWith(boom);

    const throwConfig = middlewareModule.composeServerMiddlewares({}, [
      () => {
        throw boom;
      },
    ]);
    const onThrow = jest.fn();
    throwConfig.server?.enhanceMiddleware?.(jest.fn(), {})(
      {},
      createMockResponse(),
      onThrow,
    );
    expect(onThrow).toHaveBeenCalledWith(boom);

    const asyncConfig = middlewareModule.composeServerMiddlewares({}, [
      async () => {
        throw boom;
      },
    ]);
    const onAsync = jest.fn();
    asyncConfig.server?.enhanceMiddleware?.(jest.fn(), {})(
      {},
      createMockResponse(),
      onAsync,
    );
    await Promise.resolve();
    expect(onAsync).toHaveBeenCalledWith(boom);

    const doubleNextConfig = middlewareModule.composeServerMiddlewares({}, [
      (_req, _res, next) => {
        next();
        next();
      },
    ]);
    const onDouble = jest.fn();
    doubleNextConfig.server?.enhanceMiddleware?.(
      (_req, _res, next) => next(),
      {},
    )({}, createMockResponse(), onDouble);
    expect(onDouble).toHaveBeenCalledWith(
      expect.objectContaining({ message: "next() called multiple times" }),
    );
  });

  it("rejects invalid middlewares and 4-arg Connect error handlers at config time", () => {
    expect(() =>
      middlewareModule.composeServerMiddlewares({}, [
        "not-a-fn" as unknown as MockMiddleware,
      ]),
    ).toThrow(TypeError);

    const errorHandler = (
      _err: unknown,
      _req: unknown,
      _res: unknown,
      _next: unknown,
    ) => undefined;

    expect(() =>
      middlewareModule.composeServerMiddlewares({}, [
        errorHandler as unknown as MockMiddleware,
      ]),
    ).toThrow(TypeError);
  });

  it("adds and deduplicates wasm asset extension in withSqliteWebConfig", () => {
    const config = sqliteWebModule.withSqliteWebConfig({});
    expect(config.resolver?.assetExts).toEqual(["wasm"]);

    const deduped = sqliteWebModule.withSqliteWebConfig(config);
    expect(deduped.resolver?.assetExts).toEqual(["wasm"]);
  });
});
