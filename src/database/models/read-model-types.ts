import type { CashFlowValidationErrorCode } from "@/features/projection-engine/models/cash-flow";

export type ReadModelLifecycleStatus = "active" | "planned" | "matured";

export type ReadModelDraftStatus = "unchanged" | "new" | "edited";

export type ReadModelCashFlowTargetIssue =
  CashFlowValidationErrorCode | "target_matured";

export type ReadModelSparklineTrend = "positive" | "nominal" | "negative";

export type SparklinePoints = readonly number[];
