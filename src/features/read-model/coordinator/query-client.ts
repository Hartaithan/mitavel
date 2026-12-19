import { isReadModelQueryKey } from "@/features/read-model/constants/query-keys";
import { QueryCache, QueryClient } from "@tanstack/react-query";

interface ReadModelQueryCallbacks {
  readonly onError?: (error: unknown) => void;
  readonly onSuccess?: () => void;
}

let queryClient: QueryClient | null = null;
let activeCallbacks: ReadModelQueryCallbacks | null = null;

// bind read-model error recovery and success callbacks and return a safe unregister hook
export const registerReadModelQueryCallbacks = (
  callbacks: ReadModelQueryCallbacks,
): (() => void) => {
  activeCallbacks = callbacks;
  return () => {
    if (activeCallbacks === callbacks) {
      activeCallbacks = null;
    }
  };
};

interface AppQueryClientOptions {
  readonly gcTime?: number;
  readonly getCallbacks?: () => ReadModelQueryCallbacks | null;
}

// create offline-first query client for local sqlite reads with read-model cache hooks
export const createAppQueryClient = (
  options?: AppQueryClientOptions,
): QueryClient =>
  new QueryClient({
    queryCache: new QueryCache({
      onError: (error, query) => {
        if (!isReadModelQueryKey(query.queryKey)) return;
        const callbacks = options?.getCallbacks?.() ?? activeCallbacks;
        callbacks?.onError?.(error);
      },
      onSuccess: (_data, query) => {
        if (!isReadModelQueryKey(query.queryKey)) return;
        const callbacks = options?.getCallbacks?.() ?? activeCallbacks;
        callbacks?.onSuccess?.();
      },
    }),
    defaultOptions: {
      queries: {
        networkMode: "always",
        staleTime: Infinity,
        gcTime: options?.gcTime ?? 60_000,
        retry: false,
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
        refetchOnMount: true,
      },
    },
  });

// return the shared app query client instance for both react and non-react callers
export const getQueryClient = (): QueryClient => {
  if (queryClient === null) queryClient = createAppQueryClient();
  return queryClient;
};
