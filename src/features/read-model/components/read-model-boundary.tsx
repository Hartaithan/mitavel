import { useReadModelRetryScope } from "@/features/read-model/hooks/use-read-model-context";
import { useReadModelGate } from "@/features/read-model/hooks/use-read-model-status";
import type { ReadModelScope } from "@/features/read-model/models/status";
import type { FC, PropsWithChildren, ReactNode } from "react";

interface ReadModelBoundaryProps extends PropsWithChildren {
  readonly scope: ReadModelScope;
  readonly fallback: ReactNode;
  readonly renderError: (error: Error, retry: () => void) => ReactNode;
}

// isolate scope-dependent content: show loading only on initial hydrating, keep children mounted on updating
export const ReadModelBoundary: FC<ReadModelBoundaryProps> = ({
  scope,
  fallback,
  renderError,
  children,
}) => {
  const gate = useReadModelGate(scope);
  const retryScope = useReadModelRetryScope();

  if (gate.kind === "error") {
    return renderError(gate.error, () => {
      void retryScope(scope);
    });
  }
  if (gate.kind === "hydrating") {
    return fallback;
  }
  return children;
};
