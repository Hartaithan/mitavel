/// <reference types="node" />
import { readFileSync } from "fs";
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
  readonly CROSS_ORIGIN_ISOLATION_HEADERS: Readonly<Record<string, string>>;
  readonly createHeadersMiddleware: (
    headers: Readonly<Record<string, string>>,
  ) => MockMiddleware;
  readonly withSqliteWebConfig: (
    config: MinimalMetroConfig,
  ) => MinimalMetroConfig;
}

interface VercelHeaderEntry {
  readonly key: string;
  readonly value: string;
}

interface VercelHeaderRule {
  readonly source: string;
  readonly headers: readonly VercelHeaderEntry[];
}

interface VercelConfig {
  readonly headers: readonly VercelHeaderRule[];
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

describe("Metro config composition and SQLite web headers", () => {
  it("keeps COOP/COEP headers in sync between Metro dev middleware and vercel.json", () => {
    const vercelRaw = readFileSync(path.resolve(cwd(), "vercel.json"), "utf8");
    const vercelConfig = JSON.parse(vercelRaw) as VercelConfig;
    const globalRule = vercelConfig.headers.find(
      (entry) => entry.source === "/(.*)",
    );

    expect(globalRule).toBeDefined();

    const vercelHeaders = Object.fromEntries(
      (globalRule?.headers ?? []).map((item) => [item.key, item.value]),
    );

    expect(vercelHeaders).toEqual(
      sqliteWebModule.CROSS_ORIGIN_ISOLATION_HEADERS,
    );
  });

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

  it("handles minimal config in withSqliteWebConfig and respects res.headersSent", () => {
    const config = sqliteWebModule.withSqliteWebConfig({});
    expect(config.resolver?.assetExts).toEqual(["wasm"]);

    const deduped = sqliteWebModule.withSqliteWebConfig(config);
    expect(deduped.resolver?.assetExts).toEqual(["wasm"]);

    const sentRes = createMockResponse(true);
    const handler = config.server?.enhanceMiddleware?.(
      (_req, _res, next) => next(),
      {},
    );
    handler?.({}, sentRes, jest.fn());
    expect(sentRes.headers).toEqual({});
  });
});
