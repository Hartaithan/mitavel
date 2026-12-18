const SERVER_MIDDLEWARES_KEY = Symbol("mitavel.metro.serverMiddlewares");

/**
 * @param {Array<Function>} middlewares
 * @param {import("http").IncomingMessage} req
 * @param {import("http").ServerResponse} res
 * @param {() => void} done
 * @param {(err?: unknown) => void} [onError]
 */
const runMiddlewares = (middlewares, req, res, done, onError) => {
  let lastIndex = -1;

  const fail = (err) => {
    if (typeof onError === "function") return onError(err);
    throw err;
  };

  const dispatch = (index) => {
    if (index <= lastIndex) {
      return fail(new Error("next() called multiple times"));
    }
    lastIndex = index;

    const handler = middlewares[index];
    if (!handler) return done();

    try {
      const result = handler(req, res, (err) =>
        err ? fail(err) : dispatch(index + 1),
      );
      if (result && typeof result.then === "function") {
        result.catch(fail);
      }
      return result;
    } catch (err) {
      return fail(err);
    }
  };

  return dispatch(0);
};

/**
 * @param {import("expo/metro-config").MetroConfig} baseConfig
 * @param {...((config: import("expo/metro-config").MetroConfig) => import("expo/metro-config").MetroConfig) | null | undefined | false} enhancers
 * @returns {import("expo/metro-config").MetroConfig}
 */
const composeMetroConfig = (baseConfig, ...enhancers) =>
  enhancers
    .filter(Boolean)
    .reduce((config, enhance) => enhance(config), baseConfig);

const validateMiddlewares = (middlewares) => {
  for (const mw of middlewares) {
    if (typeof mw !== "function") {
      throw new TypeError("Each Metro server middleware must be a function");
    }
    if (mw.length >= 4) {
      throw new TypeError(
        "Error-handling middlewares (err, req, res, next) are not supported",
      );
    }
  }
};

/**
 * appends Connect-style middlewares in FIFO order across repeated calls.
 * @param {import("expo/metro-config").MetroConfig} config
 * @param {Array<Function | null | undefined | false>} [middlewares]
 * @returns {import("expo/metro-config").MetroConfig}
 */
const composeServerMiddlewares = (config, middlewares = []) => {
  const activeMiddlewares = middlewares.filter(Boolean);
  if (activeMiddlewares.length === 0) return config;

  validateMiddlewares(activeMiddlewares);

  const existingChain = config[SERVER_MIDDLEWARES_KEY];
  const baseEnhanceMiddleware = existingChain
    ? existingChain.baseEnhanceMiddleware
    : config.server?.enhanceMiddleware;
  const queuedMiddlewares = existingChain
    ? [...existingChain.middlewares, ...activeMiddlewares]
    : [...activeMiddlewares];

  return {
    ...config,
    [SERVER_MIDDLEWARES_KEY]: {
      baseEnhanceMiddleware,
      middlewares: queuedMiddlewares,
    },
    server: {
      ...config.server,
      enhanceMiddleware: (metroMiddleware, metroServer) => {
        const baseMiddleware = baseEnhanceMiddleware
          ? baseEnhanceMiddleware(metroMiddleware, metroServer)
          : metroMiddleware;

        return (req, res, next) =>
          runMiddlewares(
            queuedMiddlewares,
            req,
            res,
            () => baseMiddleware(req, res, next),
            next,
          );
      },
    },
  };
};

module.exports = {
  composeMetroConfig,
  composeServerMiddlewares,
};
