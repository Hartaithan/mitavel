import type { ReadModelLifecycleStatus } from "@/database/models/read-model-types";
import type { CashFlowTargetIssueKind } from "@/features/cash-flow-editor/models/cash-flow-form";
import type {
  CashFlowCadence,
  CashFlowRule,
  CashFlowRuleId,
  CashFlowSchedule,
} from "@/features/projection-engine/models/cash-flow";
import type {
  InstrumentId,
  PayoutSchedule,
  ProjectionInstrument,
  SavingsAccrualBasis,
} from "@/features/projection-engine/models/instrument";
import type { LucideIcon } from "lucide-react-native";

export interface PortfolioLifecycleCounts {
  readonly active: number;
  readonly planned: number;
  readonly matured: number;
}

export interface InstrumentLabels {
  readonly displayName: (instrument: ProjectionInstrument) => string;
  readonly optionLabel: (instrument: ProjectionInstrument) => string;
  readonly badgeLabel: (
    instrument: ProjectionInstrument,
    lifecycle: ReadModelLifecycleStatus,
  ) => string;
  readonly lifecycleLabel: (
    instrument: ProjectionInstrument,
    lifecycle: ReadModelLifecycleStatus,
  ) => string;
  readonly routingLabel: (
    instrument: ProjectionInstrument,
    instrumentsById: ReadonlyMap<InstrumentId, ProjectionInstrument>,
  ) => string;
  readonly payoutScheduleLabel: (schedule: PayoutSchedule) => string;
  readonly accrualBasisLabel: (accrualBasis: SavingsAccrualBasis) => string;
  readonly scheduleSummary: (instrument: ProjectionInstrument) => string;
}

export interface CashFlowDisplay {
  readonly displayName: (rule: CashFlowRule) => string;
  readonly cadenceLabel: (cadence: CashFlowCadence) => string;
  readonly scheduleSummary: (schedule: CashFlowSchedule) => string;
  readonly signedAmount: (
    rule: CashFlowRule,
    targetInstrument: ProjectionInstrument | undefined,
  ) => string;
  readonly targetIssueLabel: (issue: CashFlowTargetIssueKind) => string;
  readonly sortRules: (
    rules: readonly CashFlowRule[],
  ) => readonly CashFlowRule[];
}

export type PortfolioHeaderFormatter = (
  totalCount: number,
  counts: PortfolioLifecycleCounts,
  ruleCount: number,
) => string;

export type CardBadgeVariant = "primary" | "warning" | "positive" | "secondary";

export interface IdentityIconConfig {
  readonly icon: LucideIcon;
  readonly containerClassName: string;
  readonly iconClassName: string;
}

export interface PortfolioModalClosedState {
  readonly kind: "closed";
}

export interface PortfolioModalCreateState {
  readonly kind: "create";
}

export interface PortfolioModalEditState {
  readonly kind: "edit";
  readonly instrumentId: InstrumentId;
}

export interface PortfolioModalOverrideState {
  readonly kind: "override";
  readonly instrumentId: InstrumentId;
}

export interface PortfolioModalCreateCashFlowState {
  readonly kind: "create_cash_flow";
}

export interface PortfolioModalEditCashFlowState {
  readonly kind: "edit_cash_flow";
  readonly ruleId: CashFlowRuleId;
}

export type PortfolioModalState =
  | PortfolioModalClosedState
  | PortfolioModalCreateState
  | PortfolioModalEditState
  | PortfolioModalOverrideState
  | PortfolioModalCreateCashFlowState
  | PortfolioModalEditCashFlowState;

export type CashFlowDraftStatus = "new" | "edited";
